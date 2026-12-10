import crypto from 'crypto';
import type { z } from 'zod';
import { AppError } from '../../lib/errors';
import { buildPaginationMeta } from '../../lib/pagination';
import type { AuthenticatedUser } from '../../middleware/auth';
import {
  AuditLogModel,
  BusModel,
  ComplaintModel,
  NotificationModel,
  type IComplaint,
} from '../../models';
import type {
  listComplaintsQuerySchema,
  submitComplaintSchema,
  updateComplaintStatusSchema,
} from './complaint.schema';

function formatComplaintDto(c: IComplaint | Record<string, unknown>, includeReporter: boolean) {
  const doc = c as IComplaint;
  return {
    id: doc.complaintId,
    complaintAgainst: doc.targetType,
    targetType: doc.targetType,
    targetId: doc.targetId,
    targetName: doc.targetName,
    busId: doc.busId,
    busLicensePlate: doc.plate,
    company: doc.company,
    routeId: doc.routeId,
    checkpointId: doc.checkpointId,
    checkpointName: doc.checkpointName,
    category: doc.category,
    categoryBn: doc.categoryBn,
    description: doc.message,
    photoUrl: doc.photoUrl,
    status: doc.status,
    createdAt: doc.createdAt
      ? new Date(doc.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: '2-digit',
          year: 'numeric',
        })
      : '',
    createdAtIso: doc.createdAt,
    timeline: doc.timeline,
    resolutionNote: doc.resolutionNote,
    ...(includeReporter ? { reporterId: doc.reporterId } : {}),
  };
}

export async function submitComplaint(
  user: AuthenticatedUser,
  input: z.infer<typeof submitComplaintSchema>
) {
  let ownerId: string | undefined;
  let company: string | undefined;
  let routeId: string | undefined;
  let busId = input.busId;
  let plate = input.busLicensePlate;

  if (input.busId || input.busLicensePlate) {
    const bus = await BusModel.findOne({
      $or: [
        ...(input.busId ? [{ code: input.busId }] : []),
        ...(input.busLicensePlate ? [{ plate: input.busLicensePlate }] : []),
      ],
    }).lean();

    if (bus) {
      busId = bus.code;
      plate = bus.plate;
      ownerId = bus.ownerId;
      company = bus.company;
      routeId = bus.routeId;
    }
  }

  const nowTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const complaintId = `C-${crypto.randomInt(1000, 99999)}`;

  const created = await ComplaintModel.create({
    complaintId,
    reporterId: user.uid,
    targetType: input.complaintAgainst,
    targetId: input.targetCheckerId ?? busId,
    targetName: input.targetName,
    busId,
    plate,
    ownerId,
    company,
    routeId,
    checkpointId: input.checkpointId,
    checkpointName: input.checkpointName,
    category: input.category,
    categoryBn: input.categoryBn || input.category,
    message: input.description,
    photoUrl: input.photoUrl,
    status: 'open',
    timeline: [
      { title: 'Submitted', time: nowTime, isCompleted: true },
      { title: 'Forwarded to Bus Owner / Admin', time: 'Pending', isCompleted: false },
      { title: 'In Review', time: 'Pending', isCompleted: false },
      { title: 'Resolved', time: 'Pending', isCompleted: false },
    ],
  });

  return formatComplaintDto(created, true);
}

export async function listComplaints(
  user: AuthenticatedUser,
  query: z.infer<typeof listComplaintsQuerySchema>
) {
  const filter: Record<string, unknown> = {};

  if (user.role === 'passenger') {
    filter.reporterId = user.uid;
  } else if (user.role === 'bus_owner') {
    filter.ownerId = user.uid;
    filter.targetType = { $in: ['bus', 'bus_staff'] };
  } else if (user.role !== 'government') {
    throw new AppError(403, 'FORBIDDEN', 'Role is not allowed to list complaints');
  }

  if (query.status) filter.status = query.status;
  if (query.against) filter.targetType = query.against;
  if (query.company && user.role === 'government') filter.company = query.company;
  if (query.routeId && user.role === 'government') filter.routeId = query.routeId;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { complaintId: regex },
      { category: regex },
      { targetName: regex },
      { plate: regex },
    ];
  }

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    ComplaintModel.find(filter)
      .sort({ createdAt: sortDir })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ComplaintModel.countDocuments(filter),
  ]);

  const includeReporter = user.role === 'passenger' || user.role === 'government';

  return {
    items: items.map((c) => formatComplaintDto(c, includeReporter)),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getComplaintById(user: AuthenticatedUser, complaintId: string) {
  const c = await ComplaintModel.findOne({ complaintId }).lean();
  if (!c) {
    throw new AppError(404, 'NOT_FOUND', `Complaint '${complaintId}' not found`);
  }

  if (user.role === 'passenger' && c.reporterId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view your own complaints');
  }
  if (user.role === 'bus_owner' && (c.ownerId !== user.uid || c.targetType === 'checker')) {
    throw new AppError(403, 'FORBIDDEN', 'You can only view complaints targeting your own fleet');
  }
  if (user.role === 'checker') {
    throw new AppError(403, 'FORBIDDEN', 'Checkers cannot inspect complaint records');
  }

  const includeReporter = user.role === 'passenger' || user.role === 'government';
  return formatComplaintDto(c, includeReporter);
}

export async function updateComplaintStatus(
  user: AuthenticatedUser,
  complaintId: string,
  input: z.infer<typeof updateComplaintStatusSchema>
) {
  const existing = await ComplaintModel.findOne({ complaintId }).lean();
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', `Complaint '${complaintId}' not found`);
  }

  if (user.role === 'bus_owner') {
    if (existing.ownerId !== user.uid || existing.targetType === 'checker') {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Bus owners can only respond to complaints against their own fleet'
      );
    }
  } else if (user.role !== 'government') {
    throw new AppError(403, 'FORBIDDEN', 'Not permitted to update complaint status');
  }

  const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const nextTimeline = (existing.timeline || []).map((step) => {
    if (step.title === 'Forwarded to Bus Owner / Admin' || step.title === 'In Review') {
      return { ...step, isCompleted: true, time: step.time === 'Pending' ? nowStr : step.time };
    }
    if (step.title === 'Resolved' && input.status === 'resolved') {
      return { ...step, isCompleted: true, time: nowStr };
    }
    return step;
  });

  const updated = await ComplaintModel.findOneAndUpdate(
    { complaintId },
    {
      $set: {
        status: input.status,
        timeline: nextTimeline,
        ...(input.resolutionNote ? { resolutionNote: input.resolutionNote } : {}),
      },
    },
    { new: true }
  ).lean();

  await AuditLogModel.create({
    action: 'complaint_status_changed',
    actorUid: user.uid,
    actorRole: user.role!,
    entityType: 'complaint',
    entityId: complaintId,
    beforeSummary: { status: existing.status },
    afterSummary: { status: input.status },
    reason: input.resolutionNote,
  });

  if (input.status === 'resolved') {
    await NotificationModel.create({
      notificationId: `notif-${crypto.randomUUID().slice(0, 10)}`,
      userId: existing.reporterId,
      type: 'complaint_resolved',
      title: `Complaint #${complaintId} Resolved`,
      titleBn: `অভিযোগ #${complaintId} সমাধান হয়েছে`,
      message: input.resolutionNote || 'Authority has reviewed and resolved your complaint.',
      messageBn: input.resolutionNote || 'কর্তৃপক্ষ আপনার অভিযোগ পর্যালোচনা করে সমাধান করেছে।',
      isUnread: true,
      complaintId,
    });
  }

  return formatComplaintDto(updated!, user.role === 'government');
}

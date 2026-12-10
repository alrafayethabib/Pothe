import crypto from 'crypto';
import type { z } from 'zod';
import type { CrowdStatus, Direction } from '../../config/constants';
import { getEnv } from '../../config/env';
import { AppError } from '../../lib/errors';
import { calculateDistanceMeters } from '../../lib/geo';
import { buildPaginationMeta } from '../../lib/pagination';
import type { AuthenticatedUser } from '../../middleware/auth';
import {
  AuditLogModel,
  BusLatestStatusModel,
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  IdempotencyModel,
  NotificationModel,
  PassengerCountModel,
  RouteModel,
  RouteSubscriptionModel,
  type IPassengerCount,
} from '../../models';
import type {
  correctCountSchema,
  listCountsQuerySchema,
  offlineSyncSchema,
  submitCountSchema,
} from './count.schema';

export function formatCountDto(entry: IPassengerCount | Record<string, unknown>) {
  const e = entry as IPassengerCount;
  const nowMs = Date.now();
  const graceMs = new Date(e.graceExpiresAt).getTime();
  const secondsRemainingInGrace = Math.max(0, Math.floor((graceMs - nowMs) / 1000));
  const isLocked = e.status === 'voided' || secondsRemainingInGrace === 0;

  return {
    id: e.entryId,
    busId: e.busId,
    licensePlate: e.plate,
    plate: e.plate,
    company: e.company,
    companyBn: e.companyBn,
    routeId: e.routeId,
    checkpointId: e.checkpointId,
    checkpointName: e.checkpointName,
    checkpointNameBn: e.checkpointNameBn,
    direction: e.direction,
    tripId: e.tripId,
    timestamp: new Date(e.recordedAt).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    recordedAt: e.recordedAt,
    sittingCount: e.sitting,
    standingCount: e.standing,
    totalCount: e.total,
    capacityPercent: e.capacityPercent,
    anomaly: e.anomaly,
    anomalyReason: e.anomalyReason,
    status: e.status,
    originalSitting: e.originalSitting,
    originalStanding: e.originalStanding,
    correctionReason: e.correctionReason,
    distanceMeters: e.distanceMeters,
    geofenceVerified: e.geofenceVerified,
    isLocked,
    secondsRemainingInGrace,
  };
}

function computeCrowdStatus(
  total: number,
  seatingCapacity: number,
  totalCapacity: number
): CrowdStatus {
  if (total <= Math.floor(seatingCapacity * 0.85)) return 'low';
  if (total <= totalCapacity) return 'medium';
  return 'high';
}

function buildTripId(busId: string, direction: Direction, date: Date): string {
  const dayStr = date.toISOString().slice(0, 10);
  const block = Math.floor(date.getUTCHours() / 2);
  return `${busId}_${dayStr}_${direction}_${block}`;
}

async function triggerRouteSubscriptionNotifications(params: {
  routeId: string;
  busId: string;
  plate: string;
  company: string;
  companyBn: string;
  checkpointName: string;
  checkpointNameBn: string;
  crowdStatus: CrowdStatus;
}) {
  const subs = await RouteSubscriptionModel.find({
    routeId: params.routeId,
    isEnabled: true,
  }).lean();

  if (subs.length === 0) return;

  const availabilityMsg =
    params.crowdStatus === 'low'
      ? 'Seats available.'
      : params.crowdStatus === 'medium'
        ? 'Standing room available.'
        : 'Bus is heavily crowded.';
  const availabilityMsgBn =
    params.crowdStatus === 'low'
      ? 'আসন খালি আছে।'
      : params.crowdStatus === 'medium'
        ? 'দাঁড়িয়ে যাওয়ার জায়গা আছে।'
        : 'বাসে অতিরিক্ত ভিড় রয়েছে।';

  const docs = subs.map((sub) => ({
    notificationId: `notif-${crypto.randomUUID().slice(0, 10)}`,
    userId: sub.userId,
    type: 'bus_approaching' as const,
    title: `Bus ${params.plate} passed ${params.checkpointName}`,
    titleBn: `বাস ${params.plate} ${params.checkpointNameBn} অতিক্রম করেছে`,
    message: `${params.company} passed ${params.checkpointName}. ${availabilityMsg}`,
    messageBn: `${params.companyBn} ${params.checkpointNameBn} অতিক্রম করেছে। ${availabilityMsgBn}`,
    isUnread: true,
    etaPill: 'Live Update',
    busId: params.busId,
    routeId: params.routeId,
  }));

  await NotificationModel.insertMany(docs);
}

export async function submitCount(
  user: AuthenticatedUser,
  input: z.infer<typeof submitCountSchema>,
  headerIdempotencyKey?: string,
  offlineOptions?: { clientRecordedAt: Date; syncedAt: Date }
) {
  const env = getEnv();
  const rawIdemKey = headerIdempotencyKey?.trim() || input.idempotencyKey?.trim();
  const scopedIdemKey = rawIdemKey ? `${user.uid}:${rawIdemKey}` : undefined;

  if (scopedIdemKey) {
    const existingIdem = await IdempotencyModel.findOne({ key: scopedIdemKey }).lean();
    if (existingIdem) {
      return {
        fromCache: true,
        statusCode: existingIdem.statusCode,
        body: existingIdem.responseBody,
      };
    }
  }

  // 1. Verify checker assignment & bus belong to the same route/checkpoint
  const [assignment, bus] = await Promise.all([
    CheckerAssignmentModel.findOne({
      checkerId: user.uid,
      checkpointId: input.checkpointId,
      active: true,
    }).lean(),
    BusModel.findOne({
      $or: [{ code: input.busId }, { plate: input.busId }],
    }).lean(),
  ]);

  if (!assignment) {
    throw new AppError(
      403,
      'FORBIDDEN',
      `Checker is not assigned to checkpoint '${input.checkpointId}'`
    );
  }
  if (!bus) {
    throw new AppError(404, 'NOT_FOUND', `Bus '${input.busId}' not found`);
  }
  if (bus.routeId !== assignment.routeId) {
    throw new AppError(
      403,
      'FORBIDDEN',
      `Bus '${bus.code}' operates on route '${bus.routeId}', outside checker's assigned route '${assignment.routeId}'`
    );
  }

  const [route, checkpoint] = await Promise.all([
    RouteModel.findOne({ code: assignment.routeId }).lean(),
    CheckpointModel.findOne({
      routeId: assignment.routeId,
      checkpointId: input.checkpointId,
    }).lean(),
  ]);
  if (!route || !checkpoint) {
    throw new AppError(404, 'NOT_FOUND', 'Assigned route or checkpoint not found');
  }

  // 2. Geofence radius check against checkpoint coordinates
  const cpLng = checkpoint.location.coordinates[0];
  const cpLat = checkpoint.location.coordinates[1];
  const distanceMeters = calculateDistanceMeters(input.deviceLat, input.deviceLng, cpLat, cpLng);
  if (distanceMeters > checkpoint.radiusMeters) {
    throw new AppError(
      403,
      'GEOFENCE_VIOLATION',
      `Geofence validation failed: device is ${distanceMeters}m away (max allowed ${checkpoint.radiusMeters}m)`,
      { distanceMeters, allowedRadiusMeters: checkpoint.radiusMeters }
    );
  }

  // 3. Capacity hard limit (>300%) vs anomaly flag (>120%)
  const totalCount = input.sittingCount + input.standingCount;
  const capacityPercent = Number(((totalCount / bus.capacity.total) * 100).toFixed(1));
  const maxAllowed = Math.floor(bus.capacity.total * (env.MAX_CAPACITY_PERCENT / 100));

  if (totalCount > maxAllowed) {
    throw new AppError(
      400,
      'CAPACITY_EXCEEDED',
      `Total passenger count (${totalCount}) exceeds maximum allowed threshold (${env.MAX_CAPACITY_PERCENT}% of ${bus.capacity.total} = ${maxAllowed})`,
      { totalCount, maxAllowed, maxCapacityPercent: env.MAX_CAPACITY_PERCENT }
    );
  }

  const anomalyThreshold = Math.floor(bus.capacity.total * (env.ANOMALY_CAPACITY_PERCENT / 100));
  const isAnomaly = totalCount > anomalyThreshold;
  const anomalyReason = isAnomaly
    ? `Count (${totalCount}) exceeds ${env.ANOMALY_CAPACITY_PERCENT}% of capacity (${bus.capacity.total})`
    : undefined;

  // 4. Server-generated timestamp (or original timestamp + syncedAt for offline sync)
  const recordedAt = offlineOptions ? offlineOptions.clientRecordedAt : new Date();
  const syncedAt = offlineOptions ? offlineOptions.syncedAt : undefined;
  const graceBaseTime = syncedAt ?? recordedAt;
  const graceExpiresAt = new Date(graceBaseTime.getTime() + env.COUNT_GRACE_WINDOW_SECONDS * 1000);

  const entryId = `entry-${crypto.randomUUID().slice(0, 10)}`;
  const tripId = buildTripId(bus.code, input.direction, recordedAt);

  const created = await PassengerCountModel.create({
    entryId,
    busId: bus.code,
    plate: bus.plate,
    company: bus.company,
    companyBn: bus.companyBn,
    ownerId: bus.ownerId,
    routeId: route.code,
    checkpointId: checkpoint.checkpointId,
    checkpointName: checkpoint.name,
    checkpointNameBn: checkpoint.nameBn,
    checkerId: user.uid,
    direction: input.direction,
    tripId,
    sitting: input.sittingCount,
    standing: input.standingCount,
    total: totalCount,
    capacityPercent,
    anomaly: isAnomaly,
    anomalyReason,
    status: 'saved',
    recordedAt,
    syncedAt,
    graceExpiresAt,
    location: { type: 'Point', coordinates: [input.deviceLng, input.deviceLat] },
    distanceMeters,
    geofenceVerified: true,
    ...(scopedIdemKey ? { idempotencyKey: scopedIdemKey } : {}),
  });

  const crowdStatus = computeCrowdStatus(totalCount, bus.capacity.sitting, bus.capacity.total);

  // 5. Upsert 1:1 busLatestStatus + update checkpoint snapshot + Audit logs + Notifications
  await Promise.all([
    BusLatestStatusModel.findOneAndUpdate(
      { busId: bus.code },
      {
        $set: {
          busId: bus.code,
          plate: bus.plate,
          company: bus.company,
          companyBn: bus.companyBn,
          ownerId: bus.ownerId,
          routeId: route.code,
          direction: input.direction,
          lastCheckpointId: checkpoint.checkpointId,
          lastCheckpointName: checkpoint.name,
          lastCheckpointNameBn: checkpoint.nameBn,
          lastCheckpointOrder: checkpoint.order,
          lastEntryId: entryId,
          recordedAt,
          sitting: input.sittingCount,
          standing: input.standingCount,
          total: totalCount,
          sittingCapacity: bus.capacity.sitting,
          standingCapacity: bus.capacity.standing,
          crowdLevel: crowdStatus,
          anomaly: isAnomaly,
        },
      },
      { upsert: true, new: true }
    ),
    CheckpointModel.updateOne(
      { checkpointId: checkpoint.checkpointId },
      {
        $set: {
          currentSitting: input.sittingCount,
          currentStanding: input.standingCount,
          crowdLevel: crowdStatus,
          lastUpdatedAt: recordedAt,
        },
      }
    ),
    AuditLogModel.create({
      action: isAnomaly ? 'count_anomaly' : 'count_created',
      actorUid: user.uid,
      actorRole: user.role!,
      entityType: 'count',
      entityId: entryId,
      afterSummary: {
        busId: bus.code,
        checkpointId: checkpoint.checkpointId,
        sitting: input.sittingCount,
        standing: input.standingCount,
        anomaly: isAnomaly,
      },
      ...(anomalyReason ? { reason: anomalyReason } : {}),
    }),
    triggerRouteSubscriptionNotifications({
      routeId: route.code,
      busId: bus.code,
      plate: bus.plate,
      company: bus.company,
      companyBn: bus.companyBn,
      checkpointName: checkpoint.name,
      checkpointNameBn: checkpoint.nameBn,
      crowdStatus,
    }),
  ]);

  const dto = formatCountDto(created);

  if (scopedIdemKey) {
    await IdempotencyModel.create({
      key: scopedIdemKey,
      statusCode: 201,
      responseBody: dto,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
  }

  return { fromCache: false, statusCode: 201, body: dto };
}

export async function syncOfflineEntries(
  user: AuthenticatedUser,
  input: z.infer<typeof offlineSyncSchema>
) {
  const syncedAt = new Date();
  const results: Array<{
    clientEntryId: string;
    status: 'synced' | 'failed';
    entry?: unknown;
    error?: string;
  }> = [];
  let syncedCount = 0;

  for (const item of input.entries) {
    try {
      const res = await submitCount(user, item, item.clientEntryId, {
        clientRecordedAt: new Date(item.clientRecordedAt),
        syncedAt,
      });
      if (!res.fromCache) {
        syncedCount += 1;
      }
      results.push({ clientEntryId: item.clientEntryId, status: 'synced', entry: res.body });
    } catch (err) {
      results.push({
        clientEntryId: item.clientEntryId,
        status: 'failed',
        error: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }

  return { syncedCount, results };
}

export async function listCounts(
  user: AuthenticatedUser | undefined,
  query: z.infer<typeof listCountsQuerySchema>
) {
  const filter: Record<string, unknown> = {};

  if (!user || user.role === 'passenger') {
    filter.status = { $nin: ['voided', 'pending_sync'] };
    if (query.routeId) filter.routeId = query.routeId;
  } else if (user.role === 'checker') {
    filter.checkerId = user.uid;
    if (query.status) filter.status = query.status;
  } else if (user.role === 'bus_owner') {
    filter.ownerId = user.uid;
    if (query.status) filter.status = query.status;
  } else {
    if (query.status) filter.status = query.status;
    if (query.routeId) filter.routeId = query.routeId;
  }

  if (query.busId) filter.busId = query.busId;
  if (query.checkpointId) filter.checkpointId = query.checkpointId;
  if (query.anomaly !== undefined) filter.anomaly = query.anomaly;

  const sortDir = query.sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    PassengerCountModel.find(filter)
      .sort({ recordedAt: sortDir })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    PassengerCountModel.countDocuments(filter),
  ]);

  return {
    items: items.map((e) => formatCountDto(e)),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getCountById(user: AuthenticatedUser, entryId: string) {
  const entry = await PassengerCountModel.findOne({ entryId }).lean();
  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', `Count entry '${entryId}' not found`);
  }

  if (user.role === 'checker' && entry.checkerId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'Checker can only view own count entries');
  }
  if (user.role === 'bus_owner' && entry.ownerId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'Owner can only view count entries for own buses');
  }

  return formatCountDto(entry);
}

function assertCanMutateEntry(user: AuthenticatedUser, entry: IPassengerCount) {
  if (entry.status === 'voided') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Entry is already voided');
  }

  const withinGraceWindow = Date.now() <= new Date(entry.graceExpiresAt).getTime();

  if (withinGraceWindow) {
    if (user.role !== 'checker' || entry.checkerId !== user.uid) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'During the grace window, only the submitting checker may correct or void this entry'
      );
    }
  } else {
    if (user.role === 'checker') {
      throw new AppError(
        403,
        'GRACE_WINDOW_EXPIRED',
        'Grace window has expired; only government may correct or void this entry'
      );
    }
    if (user.role !== 'government') {
      throw new AppError(403, 'FORBIDDEN', 'Only government may modify entries after grace window');
    }
  }
}

export async function correctCount(
  user: AuthenticatedUser,
  entryId: string,
  input: z.infer<typeof correctCountSchema>
) {
  const entry = await PassengerCountModel.findOne({ entryId }).lean();
  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', `Count entry '${entryId}' not found`);
  }

  assertCanMutateEntry(user, entry);

  const bus = await BusModel.findOne({ code: entry.busId }).lean();
  const env = getEnv();
  const totalCount = input.sittingCount + input.standingCount;

  if (bus) {
    const maxAllowed = Math.floor(bus.capacity.total * (env.MAX_CAPACITY_PERCENT / 100));
    if (totalCount > maxAllowed) {
      throw new AppError(
        400,
        'CAPACITY_EXCEEDED',
        `Corrected total (${totalCount}) exceeds maximum allowed threshold (${maxAllowed})`
      );
    }
  }

  const totalCap = bus?.capacity.total ?? 76;
  const capacityPercent = Number(((totalCount / totalCap) * 100).toFixed(1));
  const isAnomaly = totalCount > Math.floor(totalCap * (env.ANOMALY_CAPACITY_PERCENT / 100));

  const updated = await PassengerCountModel.findOneAndUpdate(
    { entryId },
    {
      $set: {
        originalSitting: entry.originalSitting ?? entry.sitting,
        originalStanding: entry.originalStanding ?? entry.standing,
        sitting: input.sittingCount,
        standing: input.standingCount,
        total: totalCount,
        capacityPercent,
        anomaly: isAnomaly,
        correctionReason: input.correctionReason,
        correctedByUid: user.uid,
        correctedByRole: user.role!,
        status: 'corrected',
      },
    },
    { new: true }
  ).lean();

  if (bus) {
    const crowdLevel = computeCrowdStatus(totalCount, bus.capacity.sitting, totalCap);
    await BusLatestStatusModel.updateOne(
      { busId: entry.busId, lastEntryId: entryId },
      {
        $set: {
          sitting: input.sittingCount,
          standing: input.standingCount,
          total: totalCount,
          crowdLevel,
          anomaly: isAnomaly,
        },
      }
    );
  }

  await AuditLogModel.create({
    action: 'count_corrected',
    actorUid: user.uid,
    actorRole: user.role!,
    entityType: 'count',
    entityId: entryId,
    beforeSummary: { sitting: entry.sitting, standing: entry.standing, status: entry.status },
    afterSummary: {
      sitting: input.sittingCount,
      standing: input.standingCount,
      status: 'corrected',
    },
    reason: input.correctionReason,
  });

  return formatCountDto(updated!);
}

export async function voidCount(user: AuthenticatedUser, entryId: string, reason: string) {
  const entry = await PassengerCountModel.findOne({ entryId }).lean();
  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', `Count entry '${entryId}' not found`);
  }

  assertCanMutateEntry(user, entry);

  const updated = await PassengerCountModel.findOneAndUpdate(
    { entryId },
    {
      $set: {
        status: 'voided',
        voidedByUid: user.uid,
        correctionReason: reason,
      },
    },
    { new: true }
  ).lean();

  await Promise.all([
    BusLatestStatusModel.deleteOne({ busId: entry.busId, lastEntryId: entryId }),
    AuditLogModel.create({
      action: 'count_voided',
      actorUid: user.uid,
      actorRole: user.role!,
      entityType: 'count',
      entityId: entryId,
      beforeSummary: { status: entry.status, sitting: entry.sitting, standing: entry.standing },
      afterSummary: { status: 'voided' },
      reason,
    }),
  ]);

  return formatCountDto(updated!);
}

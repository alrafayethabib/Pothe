import crypto from 'crypto';
import type { z } from 'zod';
import { AppError } from '../../lib/errors';
import { buildPaginationMeta } from '../../lib/pagination';
import { CheckerAssignmentModel, CheckpointModel, RouteModel, UserModel } from '../../models';
import type {
  createAssignmentSchema,
  listAssignmentsQuerySchema,
  updateAssignmentSchema,
} from './assignment.schema';

export async function getMyAssignment(checkerId: string) {
  const assignment = await CheckerAssignmentModel.findOne({
    checkerId,
    active: true,
  }).lean();

  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'No active shift assignment found for checker');
  }

  const [route, checkpoint] = await Promise.all([
    RouteModel.findOne({ code: assignment.routeId }).lean(),
    CheckpointModel.findOne({ checkpointId: assignment.checkpointId }).lean(),
  ]);

  return {
    ...assignment,
    isActive: assignment.active,
    routeName: route?.name,
    routeNameBn: route?.nameBn,
    checkpointLat: checkpoint?.location.coordinates[1],
    checkpointLng: checkpoint?.location.coordinates[0],
    geofenceRadiusMeters: checkpoint?.radiusMeters ?? 100,
  };
}

export async function listAssignments(query: z.infer<typeof listAssignmentsQuerySchema>) {
  const filter: Record<string, unknown> = {};
  if (query.checkerId) filter.checkerId = query.checkerId;
  if (query.routeId) filter.routeId = query.routeId;
  if (query.isActive !== undefined) filter.active = query.isActive;

  const [items, total] = await Promise.all([
    CheckerAssignmentModel.find(filter)
      .sort({ validFrom: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    CheckerAssignmentModel.countDocuments(filter),
  ]);

  return {
    items: items.map((a) => ({ ...a, isActive: a.active })),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function createAssignment(input: z.infer<typeof createAssignmentSchema>) {
  const [checker, route, checkpoint] = await Promise.all([
    UserModel.findOne({ firebaseUid: input.checkerId, role: 'checker' }).lean(),
    RouteModel.findOne({ code: input.routeId, isActive: true }).lean(),
    CheckpointModel.findOne({ routeId: input.routeId, checkpointId: input.checkpointId }).lean(),
  ]);

  if (!checker) {
    throw new AppError(400, 'VALIDATION_ERROR', 'checkerId must belong to a valid checker user');
  }
  if (!route) {
    throw new AppError(400, 'VALIDATION_ERROR', `Active route '${input.routeId}' not found`);
  }
  if (!checkpoint) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Checkpoint '${input.checkpointId}' does not belong to route '${input.routeId}'`
    );
  }

  await CheckerAssignmentModel.updateMany(
    { checkerId: input.checkerId, active: true },
    { $set: { active: false, validTo: new Date() } }
  );

  const assignment = await CheckerAssignmentModel.create({
    assignmentId: `assign-${crypto.randomUUID().slice(0, 8)}`,
    checkerId: checker.firebaseUid,
    checkerName: checker.name,
    routeId: route.code,
    checkpointId: checkpoint.checkpointId,
    checkpointName: checkpoint.name,
    checkpointNameBn: checkpoint.nameBn,
    direction: input.direction,
    shift: input.shift,
    active: true,
    validFrom: new Date(),
  });

  const obj = assignment.toObject();
  return { ...obj, isActive: obj.active };
}

export async function updateAssignment(
  assignmentId: string,
  input: z.infer<typeof updateAssignmentSchema>
) {
  const existing = await CheckerAssignmentModel.findOne({ assignmentId }).lean();
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', `Assignment '${assignmentId}' not found`);
  }

  const nextRouteId = input.routeId ?? existing.routeId;
  const nextCheckpointId = input.checkpointId ?? existing.checkpointId;

  let checkpointName = existing.checkpointName;
  let checkpointNameBn = existing.checkpointNameBn;

  if (input.routeId || input.checkpointId) {
    const [route, cp] = await Promise.all([
      RouteModel.findOne({ code: nextRouteId }).lean(),
      CheckpointModel.findOne({ routeId: nextRouteId, checkpointId: nextCheckpointId }).lean(),
    ]);
    if (!route || !cp) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid routeId or checkpointId combination');
    }
    checkpointName = cp.name;
    checkpointNameBn = cp.nameBn;
  }

  const updated = await CheckerAssignmentModel.findOneAndUpdate(
    { assignmentId },
    {
      $set: {
        ...(input.routeId ? { routeId: input.routeId } : {}),
        ...(input.checkpointId ? { checkpointId: input.checkpointId } : {}),
        ...(input.direction ? { direction: input.direction } : {}),
        ...(input.shift ? { shift: input.shift } : {}),
        ...(input.isActive !== undefined ? { active: input.isActive } : {}),
        checkpointName,
        checkpointNameBn,
      },
    },
    { new: true }
  ).lean();

  return { ...updated!, isActive: updated!.active };
}

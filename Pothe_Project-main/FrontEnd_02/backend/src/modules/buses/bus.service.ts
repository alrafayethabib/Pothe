import type { z } from 'zod';
import { AppError } from '../../lib/errors';
import { formatTimeAgo } from '../../lib/geo';
import { buildPaginationMeta } from '../../lib/pagination';
import type { AuthenticatedUser } from '../../middleware/auth';
import {
  BusLatestStatusModel,
  BusModel,
  CheckerAssignmentModel,
  CheckpointModel,
  RouteModel,
  UserModel,
  type IBus,
} from '../../models';
import { formatRouteDto } from '../routes/route.service';
import type { createBusSchema, listBusesQuerySchema, updateBusSchema } from './bus.schema';

export function formatBusDto(bus: IBus) {
  return {
    id: bus.code,
    code: bus.code,
    licensePlate: bus.plate,
    plate: bus.plate,
    company: bus.company,
    companyBn: bus.companyBn,
    ownerId: bus.ownerId,
    routeId: bus.routeId,
    seatingCapacity: bus.capacity.sitting,
    standingCapacity: bus.capacity.standing,
    totalCapacity: bus.capacity.total,
    capacity: bus.capacity,
    driverName: bus.driverName,
    status: bus.status,
  };
}

export async function listBuses(
  user: AuthenticatedUser,
  query: z.infer<typeof listBusesQuerySchema>
) {
  const filter: Record<string, unknown> = {};

  if (user.role === 'bus_owner') {
    filter.ownerId = user.uid;
  } else if (user.role === 'checker') {
    const assignment = await CheckerAssignmentModel.findOne({
      checkerId: user.uid,
      active: true,
    }).lean();
    if (!assignment) {
      throw new AppError(403, 'FORBIDDEN', 'Checker has no active route assignment');
    }
    filter.routeId = assignment.routeId;
  } else if (query.routeId) {
    filter.routeId = query.routeId;
  }

  if (query.status) filter.status = query.status;
  if (query.company && user.role === 'government') filter.company = query.company;
  if (query.search) {
    const regex = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ plate: regex }, { driverName: regex }, { company: regex }];
  }

  const sortFieldMap: Record<string, string> = {
    licensePlate: 'plate',
    plate: 'plate',
    company: 'company',
    status: 'status',
    createdAt: 'createdAt',
  };
  const sortField = (query.sortBy && sortFieldMap[query.sortBy]) || 'createdAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;

  const [buses, total] = await Promise.all([
    BusModel.find(filter)
      .sort({ [sortField]: sortDir })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    BusModel.countDocuments(filter),
  ]);

  return {
    items: buses.map((b) => formatBusDto(b)),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getBusDetail(busIdOrPlate: string, user?: AuthenticatedUser) {
  const bus = await BusModel.findOne({
    $or: [{ code: busIdOrPlate }, { plate: busIdOrPlate }],
  }).lean();

  if (!bus) {
    throw new AppError(404, 'NOT_FOUND', `Bus '${busIdOrPlate}' not found`);
  }

  if (user?.role === 'bus_owner' && bus.ownerId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You can only access buses owned by your account');
  }

  if (user?.role === 'checker') {
    const assignment = await CheckerAssignmentModel.findOne({
      checkerId: user.uid,
      routeId: bus.routeId,
      active: true,
    }).lean();
    if (!assignment) {
      throw new AppError(403, 'FORBIDDEN', 'Checker can only access buses on assigned route');
    }
  }

  const [route, checkpoints, latest] = await Promise.all([
    RouteModel.findOne({ code: bus.routeId }).lean(),
    CheckpointModel.find({ routeId: bus.routeId }).sort({ order: 1 }).lean(),
    BusLatestStatusModel.findOne({ busId: bus.code }).lean(),
  ]);

  let estimatedPosition;
  if (latest) {
    const totalCheckpoints = checkpoints.length || 1;
    estimatedPosition = {
      id: bus.code,
      licensePlate: bus.plate,
      company: bus.company,
      companyBn: bus.companyBn,
      routeId: bus.routeId,
      etaMinutes: 6,
      confidenceScore: 90,
      probabilityTier: 'most_likely' as const,
      lastSeenCheckpoint: latest.lastCheckpointName,
      lastSeenCheckpointBn: latest.lastCheckpointNameBn,
      lastSeenTimeAgo: formatTimeAgo(new Date(latest.recordedAt)),
      sittingCount: latest.sitting,
      sittingCapacity: bus.capacity.sitting,
      standingCount: latest.standing,
      standingCapacity: bus.capacity.standing,
      crowdStatus: latest.crowdLevel,
      currentSegmentProgress:
        totalCheckpoints > 1
          ? Number(((latest.lastCheckpointOrder - 0.5) / totalCheckpoints).toFixed(2))
          : 0.5,
    };
  }

  return {
    bus: formatBusDto(bus),
    estimatedPosition,
    route: route ? formatRouteDto(route, checkpoints) : undefined,
  };
}

export async function createBus(input: z.infer<typeof createBusSchema>) {
  const [owner, route] = await Promise.all([
    UserModel.findOne({ firebaseUid: input.ownerId, role: 'bus_owner' }).lean(),
    RouteModel.findOne({ code: input.routeId }).lean(),
  ]);

  if (!owner) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ownerId must reference a valid bus_owner user');
  }
  if (!route) {
    throw new AppError(400, 'VALIDATION_ERROR', `Route '${input.routeId}' does not exist`);
  }

  const code =
    input.busId ??
    `bus-${input.company
      .split(' ')[0]
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')}-${input.licensePlate.toLowerCase().replace(/[^a-z0-9]/g, '')}`;

  const created = await BusModel.create({
    code,
    plate: input.licensePlate,
    company: input.company,
    companyBn: input.companyBn,
    ownerId: input.ownerId,
    routeId: input.routeId,
    capacity: {
      sitting: input.seatingCapacity,
      standing: input.standingCapacity,
      total: input.seatingCapacity + input.standingCapacity,
    },
    driverName: input.driverName,
    status: input.status,
  });

  return formatBusDto(created);
}

export async function updateBus(
  user: AuthenticatedUser,
  busId: string,
  input: z.infer<typeof updateBusSchema>
) {
  const existing = await BusModel.findOne({ code: busId }).lean();
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', `Bus '${busId}' not found`);
  }

  if (user.role === 'bus_owner' && existing.ownerId !== user.uid) {
    throw new AppError(403, 'FORBIDDEN', 'You can only update your own buses');
  }

  if (input.routeId) {
    const route = await RouteModel.findOne({ code: input.routeId }).lean();
    if (!route) {
      throw new AppError(400, 'VALIDATION_ERROR', `Route '${input.routeId}' does not exist`);
    }
  }

  const nextSitting = input.seatingCapacity ?? existing.capacity.sitting;
  const nextStanding = input.standingCapacity ?? existing.capacity.standing;

  const updated = await BusModel.findOneAndUpdate(
    { code: busId },
    {
      $set: {
        ...(input.routeId ? { routeId: input.routeId } : {}),
        ...(input.driverName !== undefined ? { driverName: input.driverName } : {}),
        ...(input.status ? { status: input.status } : {}),
        capacity: {
          sitting: nextSitting,
          standing: nextStanding,
          total: nextSitting + nextStanding,
        },
      },
    },
    { new: true }
  ).lean();

  return formatBusDto(updated!);
}

import type { z } from 'zod';
import { AppError } from '../../lib/errors';
import { formatTimeAgo } from '../../lib/geo';
import { buildPaginationMeta } from '../../lib/pagination';
import { BusModel, CheckpointModel, RouteModel, type ICheckpoint, type IRoute } from '../../models';
import type { createRouteSchema, listRoutesQuerySchema, updateRouteSchema } from './route.schema';

export function formatCheckpointDto(cp: ICheckpoint) {
  return {
    id: cp.checkpointId,
    name: cp.name,
    nameBn: cp.nameBn,
    order: cp.order,
    lat: cp.location.coordinates[1],
    lng: cp.location.coordinates[0],
    geofenceRadiusMeters: cp.radiusMeters,
    avgTravelMinFromPrev: cp.avgTravelMinFromPrev,
    currentSitting: cp.currentSitting,
    currentStanding: cp.currentStanding,
    crowdLevel: cp.crowdLevel ?? 'low',
    lastUpdatedAgo: cp.lastUpdatedAt ? formatTimeAgo(new Date(cp.lastUpdatedAt)) : 'No recent scan',
  };
}

export function formatRouteDto(
  route: IRoute | Record<string, unknown>,
  checkpoints: ICheckpoint[] = [],
  busesBehindCount = 0
) {
  const r = route as IRoute;
  return {
    id: r.code,
    code: r.code,
    name: r.name,
    nameBn: r.nameBn,
    origin: r.origin,
    originBn: r.originBn,
    destination: r.destination,
    destinationBn: r.destinationBn,
    via: r.via,
    viaBn: r.viaBn,
    distanceKm: r.distanceKm,
    durationMin: r.durationMin,
    trafficLevel: r.trafficLevel,
    isRecommended: r.isRecommended,
    isActive: r.isActive,
    busesBehindCount,
    checkpoints: [...checkpoints].sort((a, b) => a.order - b.order).map(formatCheckpointDto),
  };
}

export async function listRoutes(query: z.infer<typeof listRoutesQuerySchema>) {
  const filter: Record<string, unknown> = {};
  if (query.activeOnly) filter.isActive = true;
  if (query.recommended !== undefined) filter.isRecommended = query.recommended;
  if (query.origin) {
    filter.origin = new RegExp(query.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (query.destination) {
    filter.destination = new RegExp(query.destination.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (query.q) {
    const regex = new RegExp(query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { origin: regex }, { destination: regex }, { via: regex }];
  }

  const allowedSort = new Set(['durationMin', 'distanceKm', 'name', 'isRecommended']);
  const sortField = query.sortBy && allowedSort.has(query.sortBy) ? query.sortBy : 'isRecommended';
  const sortDir = query.sortOrder === 'asc' ? 1 : -1;

  const [routes, total, busCounts] = await Promise.all([
    RouteModel.find(filter)
      .sort({ [sortField]: sortDir, durationMin: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    RouteModel.countDocuments(filter),
    BusModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'active' } },
      { $group: { _id: '$routeId', count: { $sum: 1 } } },
    ]),
  ]);

  const routeCodes = routes.map((r) => r.code);
  const allCheckpoints = await CheckpointModel.find({ routeId: { $in: routeCodes } })
    .sort({ order: 1 })
    .lean();

  const cpMap = new Map<string, ICheckpoint[]>();
  for (const cp of allCheckpoints) {
    const arr = cpMap.get(cp.routeId) ?? [];
    arr.push(cp);
    cpMap.set(cp.routeId, arr);
  }

  const countMap = new Map(busCounts.map((b) => [b._id, b.count]));

  return {
    items: routes.map((r) => formatRouteDto(r, cpMap.get(r.code) ?? [], countMap.get(r.code) ?? 0)),
    pagination: buildPaginationMeta(query.page, query.limit, total),
  };
}

export async function getRouteById(routeId: string) {
  const route = await RouteModel.findOne({ code: routeId }).lean();
  if (!route) {
    throw new AppError(404, 'NOT_FOUND', `Route '${routeId}' not found`);
  }
  const [checkpoints, activeBusCount] = await Promise.all([
    CheckpointModel.find({ routeId }).sort({ order: 1 }).lean(),
    BusModel.countDocuments({ routeId, status: 'active' }),
  ]);
  return formatRouteDto(route, checkpoints, activeBusCount);
}

export async function getRouteCheckpoints(routeId: string) {
  const route = await RouteModel.findOne({ code: routeId }).lean();
  if (!route) {
    throw new AppError(404, 'NOT_FOUND', `Route '${routeId}' not found`);
  }
  const checkpoints = await CheckpointModel.find({ routeId }).sort({ order: 1 }).lean();
  return checkpoints.map(formatCheckpointDto);
}

export async function createRoute(input: z.infer<typeof createRouteSchema>) {
  const existing = await RouteModel.findOne({ code: input.routeId }).lean();
  if (existing) {
    throw new AppError(409, 'CONFLICT', `Route '${input.routeId}' already exists`);
  }

  const sortedCps = [...input.checkpoints].sort((a, b) => a.order - b.order);

  const createdRoute = await RouteModel.create({
    code: input.routeId,
    name: input.name,
    nameBn: input.nameBn,
    origin: input.origin,
    originBn: input.originBn,
    destination: input.destination,
    destinationBn: input.destinationBn,
    via: input.via,
    viaBn: input.viaBn,
    distanceKm: input.distanceKm,
    durationMin: input.durationMin,
    trafficLevel: input.trafficLevel,
    isRecommended: input.isRecommended,
    checkpointIds: sortedCps.map((c) => c.checkpointId),
  });

  if (sortedCps.length > 0) {
    await CheckpointModel.insertMany(
      sortedCps.map((c) => ({
        checkpointId: c.checkpointId,
        routeId: input.routeId,
        name: c.name,
        nameBn: c.nameBn,
        order: c.order,
        location: { type: 'Point', coordinates: [c.lng, c.lat] },
        radiusMeters: c.geofenceRadiusMeters,
        avgTravelMinFromPrev: c.avgTravelMinFromPrev,
      }))
    );
  }

  const checkpoints = await CheckpointModel.find({ routeId: input.routeId })
    .sort({ order: 1 })
    .lean();
  return formatRouteDto(createdRoute.toObject(), checkpoints, 0);
}

export async function updateRoute(routeId: string, input: z.infer<typeof updateRouteSchema>) {
  const { checkpoints: inputCheckpoints, ...routeFields } = input;
  const updatePayload: Record<string, unknown> = { ...routeFields };

  if (inputCheckpoints) {
    const sorted = [...inputCheckpoints].sort((a, b) => a.order - b.order);
    updatePayload.checkpointIds = sorted.map((c) => c.checkpointId);
    await CheckpointModel.deleteMany({ routeId });
    if (sorted.length > 0) {
      await CheckpointModel.insertMany(
        sorted.map((c) => ({
          checkpointId: c.checkpointId,
          routeId,
          name: c.name,
          nameBn: c.nameBn,
          order: c.order,
          location: { type: 'Point', coordinates: [c.lng, c.lat] },
          radiusMeters: c.geofenceRadiusMeters,
          avgTravelMinFromPrev: c.avgTravelMinFromPrev,
        }))
      );
    }
  }

  const updated = await RouteModel.findOneAndUpdate(
    { code: routeId },
    { $set: updatePayload },
    { new: true }
  ).lean();

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', `Route '${routeId}' not found`);
  }

  const [checkpoints, activeBusCount] = await Promise.all([
    CheckpointModel.find({ routeId }).sort({ order: 1 }).lean(),
    BusModel.countDocuments({ routeId, status: 'active' }),
  ]);

  return formatRouteDto(updated, checkpoints, activeBusCount);
}

export async function deactivateRoute(routeId: string) {
  const updated = await RouteModel.findOneAndUpdate(
    { code: routeId },
    { $set: { isActive: false } },
    { new: true }
  ).lean();
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', `Route '${routeId}' not found`);
  }
  const checkpoints = await CheckpointModel.find({ routeId }).sort({ order: 1 }).lean();
  return formatRouteDto(updated, checkpoints, 0);
}

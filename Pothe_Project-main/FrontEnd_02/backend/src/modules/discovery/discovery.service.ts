import type { z } from 'zod';
import { AppError } from '../../lib/errors';
import { formatTimeAgo } from '../../lib/geo';
import {
  BusLatestStatusModel,
  BusModel,
  CheckpointModel,
  RouteModel,
  type ICheckpoint,
} from '../../models';
import { formatRouteDto } from '../routes/route.service';
import type { busesBehindQuerySchema, recommendedRoutesQuerySchema } from './discovery.schema';
import { etaEstimatorService } from './eta.service';

export async function getBusesBehindPassenger(query: z.infer<typeof busesBehindQuerySchema>) {
  const route = await RouteModel.findOne({ code: query.routeId, isActive: true }).lean();
  if (!route) {
    throw new AppError(404, 'NOT_FOUND', `Active route '${query.routeId}' not found`);
  }

  const sortedCheckpoints = await CheckpointModel.find({ routeId: route.code })
    .sort({ order: 1 })
    .lean();

  if (sortedCheckpoints.length === 0) {
    return {
      mostLikely: [],
      lessLikely: [],
      meta: { passengerCheckpointId: null, estimatorSource: 'historical_fallback' },
    };
  }

  let passengerCheckpoint: ICheckpoint | null | undefined;
  if (query.checkpointId) {
    passengerCheckpoint = sortedCheckpoints.find((c) => c.checkpointId === query.checkpointId);
    if (!passengerCheckpoint) {
      throw new AppError(
        404,
        'NOT_FOUND',
        `Checkpoint '${query.checkpointId}' not found on route '${query.routeId}'`
      );
    }
  } else {
    // Use 2dsphere index on checkpoints.location for spatial nearest-checkpoint resolution
    passengerCheckpoint = await CheckpointModel.findOne({
      routeId: route.code,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [query.lng!, query.lat!] },
        },
      },
    }).lean();
    if (!passengerCheckpoint) {
      passengerCheckpoint = sortedCheckpoints[0];
    }
  }

  const latestFilter =
    query.direction === 'up'
      ? {
          routeId: route.code,
          direction: 'up' as const,
          lastCheckpointOrder: { $lte: passengerCheckpoint.order },
        }
      : {
          routeId: route.code,
          direction: 'down' as const,
          lastCheckpointOrder: { $gte: passengerCheckpoint.order },
        };

  const [latestStatuses, activeBusDocs] = await Promise.all([
    BusLatestStatusModel.find(latestFilter).sort({ recordedAt: -1 }).lean(),
    BusModel.find({ routeId: route.code, status: 'active' }, { code: 1 }).lean(),
  ]);

  const activeBusCodes = new Set(activeBusDocs.map((b) => b.code));
  const checkpointById = new Map(sortedCheckpoints.map((c) => [c.checkpointId, c]));
  const mostLikely = [];
  const lessLikely = [];
  let estimatorSource: 'google_maps' | 'historical_fallback' = 'historical_fallback';

  for (const st of latestStatuses) {
    if (!activeBusCodes.has(st.busId)) continue;

    const lastCheckpoint = checkpointById.get(st.lastCheckpointId);
    if (!lastCheckpoint) continue;

    const seg = await etaEstimatorService.estimateSegmentTravel({
      routeId: route.code,
      direction: query.direction,
      trafficLevel: route.trafficLevel,
      checkpoints: sortedCheckpoints,
      fromCheckpoint: lastCheckpoint,
      toCheckpoint: passengerCheckpoint,
    });
    estimatorSource = seg.source;

    const elapsedMin = Math.max(0, (Date.now() - new Date(st.recordedAt).getTime()) / (60 * 1000));
    const remainingEtaMin = Math.max(1, Math.round(seg.durationMinutes - elapsedMin));

    const missingAtLastCheckpoint = elapsedMin > 15 || elapsedMin > seg.durationMinutes * 1.4;
    const probabilityTier = missingAtLastCheckpoint ? 'less_likely' : 'most_likely';
    const confidenceScore = missingAtLastCheckpoint
      ? Math.max(35, Math.round(65 - elapsedMin))
      : Math.max(72, Math.round(96 - elapsedMin * 1.5));

    const progress =
      sortedCheckpoints.length > 1
        ? Number(((lastCheckpoint.order - 1) / (sortedCheckpoints.length - 1)).toFixed(2))
        : 0.5;

    const dto = {
      id: st.busId,
      licensePlate: st.plate,
      company: st.company,
      companyBn: st.companyBn,
      routeId: st.routeId,
      etaMinutes: remainingEtaMin,
      confidenceScore,
      probabilityTier,
      lastSeenCheckpoint: st.lastCheckpointName,
      lastSeenCheckpointBn: st.lastCheckpointNameBn,
      lastSeenTimeAgo: formatTimeAgo(new Date(st.recordedAt)),
      sittingCount: st.sitting,
      sittingCapacity: st.sittingCapacity,
      standingCount: st.standing,
      standingCapacity: st.standingCapacity,
      crowdStatus: st.crowdLevel,
      ...(missingAtLastCheckpoint ? { missingAtLastCheckpoint: true } : {}),
      currentSegmentProgress: progress,
    };

    if (probabilityTier === 'most_likely') {
      mostLikely.push(dto);
    } else {
      lessLikely.push(dto);
    }
  }

  mostLikely.sort((a, b) => a.etaMinutes - b.etaMinutes);
  lessLikely.sort((a, b) => a.etaMinutes - b.etaMinutes);

  return {
    mostLikely,
    lessLikely,
    meta: {
      passengerCheckpointId: passengerCheckpoint.checkpointId,
      passengerCheckpointName: passengerCheckpoint.name,
      estimatorSource,
    },
  };
}

export async function getRecommendedRoutes(query: z.infer<typeof recommendedRoutesQuerySchema>) {
  const destRegex = new RegExp(query.destination.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const matchingCpRoutes = await CheckpointModel.distinct('routeId', { name: destRegex });

  const filter: Record<string, unknown> = {
    isActive: true,
    $or: [
      { destination: destRegex },
      { via: destRegex },
      ...(matchingCpRoutes.length > 0 ? [{ code: { $in: matchingCpRoutes } }] : []),
    ],
  };

  if (query.origin) {
    const originRegex = new RegExp(query.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const originCpRoutes = await CheckpointModel.distinct('routeId', { name: originRegex });
    filter.$and = [
      {
        $or: [
          { origin: originRegex },
          { via: originRegex },
          ...(originCpRoutes.length > 0 ? [{ code: { $in: originCpRoutes } }] : []),
        ],
      },
    ];
  }

  const routes = await RouteModel.find(filter).sort({ isRecommended: -1, durationMin: 1 }).lean();
  const routeCodes = routes.map((r) => r.code);

  const [activeCounts, allCheckpoints] = await Promise.all([
    BusModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: 'active' } },
      { $group: { _id: '$routeId', count: { $sum: 1 } } },
    ]),
    CheckpointModel.find({ routeId: { $in: routeCodes } })
      .sort({ order: 1 })
      .lean(),
  ]);

  const countMap = new Map(activeCounts.map((c) => [c._id, c.count]));
  const cpMap = new Map<string, ICheckpoint[]>();
  for (const cp of allCheckpoints) {
    const arr = cpMap.get(cp.routeId) ?? [];
    arr.push(cp);
    cpMap.set(cp.routeId, arr);
  }

  return routes.map((r) => formatRouteDto(r, cpMap.get(r.code) ?? [], countMap.get(r.code) ?? 0));
}

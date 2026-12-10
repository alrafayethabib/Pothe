import type { Direction, TrafficLevel } from '../../config/constants';
import { getEnv } from '../../config/env';
import { calculateDistanceMeters } from '../../lib/geo';
import { EtaCacheModel, type ICheckpoint } from '../../models';

export interface SegmentEtaParams {
  routeId: string;
  direction: Direction;
  trafficLevel: TrafficLevel;
  checkpoints: ICheckpoint[];
  fromCheckpoint: ICheckpoint;
  toCheckpoint: ICheckpoint;
}

export interface SegmentEtaResult {
  durationMinutes: number;
  distanceMeters: number;
  source: 'google_maps' | 'historical_fallback';
}

export interface IEtaEstimatorService {
  estimateSegmentTravel(params: SegmentEtaParams): Promise<SegmentEtaResult>;
}

const TRAFFIC_MULTIPLIER: Record<TrafficLevel, number> = {
  light: 1.0,
  moderate: 1.25,
  heavy: 1.55,
};

export class HistoricalSpeedFallbackEstimator implements IEtaEstimatorService {
  async estimateSegmentTravel(params: SegmentEtaParams): Promise<SegmentEtaResult> {
    const sorted = [...params.checkpoints].sort((a, b) => a.order - b.order);
    const fromIdx = sorted.findIndex((c) => c.checkpointId === params.fromCheckpoint.checkpointId);
    const toIdx = sorted.findIndex((c) => c.checkpointId === params.toCheckpoint.checkpointId);

    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
      return { durationMinutes: 2, distanceMeters: 400, source: 'historical_fallback' };
    }

    const start = Math.min(fromIdx, toIdx);
    const end = Math.max(fromIdx, toIdx);
    let baseMinutes = 0;
    let totalMeters = 0;

    for (let i = start + 1; i <= end; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      totalMeters += calculateDistanceMeters(
        prev.location.coordinates[1],
        prev.location.coordinates[0],
        curr.location.coordinates[1],
        curr.location.coordinates[0]
      );
      baseMinutes += curr.avgTravelMinFromPrev || 6;
    }

    const multiplier = TRAFFIC_MULTIPLIER[params.trafficLevel] ?? 1.2;
    return {
      durationMinutes: Math.max(1, Math.round(baseMinutes * multiplier)),
      distanceMeters: Math.max(300, totalMeters),
      source: 'historical_fallback',
    };
  }
}

export class GoogleMapsTrafficEstimator implements IEtaEstimatorService {
  private readonly fallback = new HistoricalSpeedFallbackEstimator();

  async estimateSegmentTravel(params: SegmentEtaParams): Promise<SegmentEtaResult> {
    const { routeId, direction, fromCheckpoint, toCheckpoint } = params;
    if (fromCheckpoint.checkpointId === toCheckpoint.checkpointId) {
      return { durationMinutes: 2, distanceMeters: 400, source: 'historical_fallback' };
    }

    const timeBucket = Math.floor(Date.now() / (15 * 60 * 1000));
    const cacheKey = `${routeId}:${direction}:${fromCheckpoint.checkpointId}:${toCheckpoint.checkpointId}:${timeBucket}`;

    const cached = await EtaCacheModel.findOne({ cacheKey }).lean();
    if (cached) {
      return {
        durationMinutes: Math.max(1, Math.round(cached.durationSeconds / 60)),
        distanceMeters: cached.distanceMeters,
        source: cached.source,
      };
    }

    const apiKey = getEnv().GOOGLE_MAPS_API_KEY;
    if (apiKey) {
      try {
        const origins = `${fromCheckpoint.location.coordinates[1]},${fromCheckpoint.location.coordinates[0]}`;
        const destinations = `${toCheckpoint.location.coordinates[1]},${toCheckpoint.location.coordinates[0]}`;
        const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(
          origins
        )}&destinations=${encodeURIComponent(destinations)}&departure_time=now&key=${encodeURIComponent(
          apiKey
        )}`;

        const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          const json = (await res.json()) as {
            status?: string;
            rows?: Array<{
              elements?: Array<{
                status?: string;
                duration_in_traffic?: { value?: number };
                duration?: { value?: number };
                distance?: { value?: number };
              }>;
            }>;
          };
          const el = json.rows?.[0]?.elements?.[0];
          const durSec = el?.duration_in_traffic?.value ?? el?.duration?.value;
          const distMeters = el?.distance?.value;

          if (json.status === 'OK' && el?.status === 'OK' && durSec && distMeters) {
            await EtaCacheModel.updateOne(
              { cacheKey },
              {
                $set: {
                  cacheKey,
                  routeId,
                  fromCheckpointId: fromCheckpoint.checkpointId,
                  toCheckpointId: toCheckpoint.checkpointId,
                  direction,
                  durationSeconds: durSec,
                  distanceMeters: distMeters,
                  source: 'google_maps',
                  expiresAt: new Date(Date.now() + 15 * 60 * 1000),
                },
              },
              { upsert: true }
            );
            return {
              durationMinutes: Math.max(1, Math.round(durSec / 60)),
              distanceMeters: distMeters,
              source: 'google_maps',
            };
          }
        }
      } catch {
        // Fallback silently on network/quota error
      }
    }

    const fb = await this.fallback.estimateSegmentTravel(params);
    await EtaCacheModel.updateOne(
      { cacheKey },
      {
        $set: {
          cacheKey,
          routeId,
          fromCheckpointId: fromCheckpoint.checkpointId,
          toCheckpointId: toCheckpoint.checkpointId,
          direction,
          durationSeconds: fb.durationMinutes * 60,
          distanceMeters: fb.distanceMeters,
          source: 'historical_fallback',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      },
      { upsert: true }
    );
    return fb;
  }
}

export const etaEstimatorService: IEtaEstimatorService = new GoogleMapsTrafficEstimator();

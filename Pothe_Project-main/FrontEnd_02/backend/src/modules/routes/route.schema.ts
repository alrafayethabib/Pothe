import { z } from 'zod';
import { TRAFFIC_LEVELS } from '../../config/constants';
import { paginationQuerySchema } from '../../lib/pagination';

export const checkpointInputSchema = z.object({
  checkpointId: z.string().min(2).max(64),
  name: z.string().min(1).max(120),
  nameBn: z.string().min(1).max(120),
  order: z.number().int().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  geofenceRadiusMeters: z.number().min(10).max(2000).default(100),
  avgTravelMinFromPrev: z.number().min(1).max(180).default(6),
});

export const createRouteSchema = z.object({
  routeId: z.string().regex(/^[a-z0-9-]+$/, 'routeId must be lowercase alphanumeric with hyphens'),
  name: z.string().min(2).max(160),
  nameBn: z.string().min(2).max(160),
  origin: z.string().min(2).max(100),
  originBn: z.string().min(2).max(100),
  destination: z.string().min(2).max(100),
  destinationBn: z.string().min(2).max(100),
  via: z.string().min(2).max(200),
  viaBn: z.string().min(2).max(200),
  distanceKm: z.number().positive(),
  durationMin: z.number().int().positive(),
  trafficLevel: z.enum(TRAFFIC_LEVELS).default('moderate'),
  isRecommended: z.boolean().default(false),
  checkpoints: z.array(checkpointInputSchema).default([]),
});

export const updateRouteSchema = createRouteSchema.partial().omit({ routeId: true }).extend({
  isActive: z.boolean().optional(),
});

export const listRoutesQuerySchema = paginationQuerySchema.extend({
  origin: z.string().optional(),
  destination: z.string().optional(),
  q: z.string().optional(),
  recommended: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
});

export const routeIdParamSchema = z.object({
  routeId: z.string().min(1),
});

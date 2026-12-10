import { z } from 'zod';
import { COUNT_STATUSES, DIRECTIONS } from '../../config/constants';
import { paginationQuerySchema } from '../../lib/pagination';

export const submitCountSchema = z.object({
  busId: z.string().min(1),
  checkpointId: z.string().min(1),
  direction: z.enum(DIRECTIONS).default('up'),
  sittingCount: z.number().int().min(0, 'sittingCount cannot be negative'),
  standingCount: z.number().int().min(0, 'standingCount cannot be negative'),
  deviceLat: z.number().min(-90).max(90),
  deviceLng: z.number().min(-180).max(180),
  idempotencyKey: z.string().min(1).max(128).optional(),
});

export const offlineSyncEntrySchema = submitCountSchema.extend({
  clientEntryId: z.string().min(1).max(128),
  clientRecordedAt: z.string().datetime(),
});

export const offlineSyncSchema = z.object({
  entries: z.array(offlineSyncEntrySchema).min(1).max(50),
});

export const correctCountSchema = z.object({
  sittingCount: z.number().int().min(0, 'sittingCount cannot be negative'),
  standingCount: z.number().int().min(0, 'standingCount cannot be negative'),
  correctionReason: z.string().min(3).max(500),
});

export const voidCountSchema = z.object({
  reason: z.string().min(3).max(500).optional().default('Voided by authorized user'),
});

export const listCountsQuerySchema = paginationQuerySchema.extend({
  routeId: z.string().optional(),
  busId: z.string().optional(),
  checkpointId: z.string().optional(),
  status: z.enum(COUNT_STATUSES).optional(),
  anomaly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const countIdParamSchema = z.object({
  entryId: z.string().min(1),
});

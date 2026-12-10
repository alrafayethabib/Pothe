import { z } from 'zod';
import { DIRECTIONS } from '../../config/constants';

export const busesBehindQuerySchema = z
  .object({
    routeId: z.string().min(1),
    checkpointId: z.string().optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    direction: z.enum(DIRECTIONS).default('up'),
  })
  .refine((q) => Boolean(q.checkpointId || (q.lat !== undefined && q.lng !== undefined)), {
    message: 'Either checkpointId or both lat and lng must be provided',
  });

export const recommendedRoutesQuerySchema = z.object({
  origin: z.string().optional(),
  destination: z.string().min(1),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

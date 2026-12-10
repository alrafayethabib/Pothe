import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination';

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const notificationIdParamSchema = z.object({
  id: z.string().min(1),
});

export const subscribeRouteSchema = z.object({
  routeId: z.string().min(1),
  isEnabled: z.boolean().default(true),
});

export const routeSubParamSchema = z.object({
  routeId: z.string().min(1),
});

import { z } from 'zod';
import { paginationQuerySchema } from '../../lib/pagination';

export const createAssignmentSchema = z.object({
  checkerId: z.string().min(1),
  routeId: z.string().min(1),
  checkpointId: z.string().min(1),
  direction: z.enum(['up', 'down', 'both']).default('both'),
  shift: z.string().min(3).max(100),
});

export const updateAssignmentSchema = z.object({
  routeId: z.string().min(1).optional(),
  checkpointId: z.string().min(1).optional(),
  direction: z.enum(['up', 'down', 'both']).optional(),
  shift: z.string().min(3).max(100).optional(),
  isActive: z.boolean().optional(),
});

export const listAssignmentsQuerySchema = paginationQuerySchema.extend({
  checkerId: z.string().optional(),
  routeId: z.string().optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const assignmentIdParamSchema = z.object({
  id: z.string().min(1),
});

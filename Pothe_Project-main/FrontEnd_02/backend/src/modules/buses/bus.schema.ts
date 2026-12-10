import { z } from 'zod';
import { BUS_STATUSES } from '../../config/constants';
import { paginationQuerySchema } from '../../lib/pagination';

export const createBusSchema = z.object({
  busId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  licensePlate: z.string().min(4).max(32),
  company: z.string().min(2).max(120),
  companyBn: z.string().min(2).max(120),
  ownerId: z.string().min(1),
  routeId: z.string().min(1),
  seatingCapacity: z.number().int().min(10).max(100),
  standingCapacity: z.number().int().min(0).max(100),
  driverName: z.string().min(2).max(100).optional(),
  status: z.enum(BUS_STATUSES).default('active'),
});

export const updateBusSchema = z.object({
  routeId: z.string().min(1).optional(),
  seatingCapacity: z.number().int().min(10).max(100).optional(),
  standingCapacity: z.number().int().min(0).max(100).optional(),
  driverName: z.string().min(2).max(100).optional(),
  status: z.enum(BUS_STATUSES).optional(),
});

export const listBusesQuerySchema = paginationQuerySchema.extend({
  routeId: z.string().optional(),
  status: z.enum(BUS_STATUSES).optional(),
  company: z.string().optional(),
  search: z.string().optional(),
});

export const busIdParamSchema = z.object({
  busId: z.string().min(1),
});

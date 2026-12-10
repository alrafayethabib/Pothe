import { z } from 'zod';
import { LANGUAGES, USER_ROLES } from '../../config/constants';
import { paginationQuerySchema } from '../../lib/pagination';

export const createStaffUserSchema = z
  .object({
    loginId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{3,32}$/, 'loginId must match ^[A-Za-z0-9_-]{3,32}$')
      .optional(),
    email: z.string().email().optional(),
    password: z.string().min(8).max(128),
    name: z.string().min(2).max(100),
    phone: z.string().min(6).max(24).optional(),
    role: z.enum(['checker', 'bus_owner', 'government']),
    company: z.string().min(2).max(120).optional(),
    language: z.enum(LANGUAGES).default('en'),
  })
  .refine((data) => Boolean(data.loginId || data.email), {
    message: 'Either loginId or email must be provided',
  })
  .refine((data) => data.role !== 'bus_owner' || Boolean(data.company), {
    message: 'company is required when creating a bus_owner account',
  });

export const sessionBodySchema = z
  .object({
    name: z.string().min(2).max(100).optional(),
    phone: z.string().min(6).max(24).optional(),
    language: z.enum(LANGUAGES).optional(),
  })
  .optional();

export const updateMeSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  phone: z.string().min(6).max(24).optional(),
  email: z.string().email().optional(),
  language: z.enum(LANGUAGES).optional(),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(['active', 'warned', 'suspended']),
  reason: z.string().min(3).max(500).optional(),
});

export const listUsersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(['active', 'warned', 'suspended']).optional(),
  company: z.string().optional(),
  search: z.string().optional(),
});

export const userIdParamSchema = z.object({
  id: z.string().min(1),
});

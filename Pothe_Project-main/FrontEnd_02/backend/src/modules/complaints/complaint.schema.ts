import { z } from 'zod';
import { COMPLAINT_AGAINST, COMPLAINT_STATUSES } from '../../config/constants';
import { getEnv } from '../../config/env';
import { isValidHttpsPhotoUrl } from '../../lib/geo';
import { paginationQuerySchema } from '../../lib/pagination';

export const submitComplaintSchema = z.object({
  complaintAgainst: z.enum(COMPLAINT_AGAINST),
  targetName: z.string().min(2).max(120),
  targetCheckerId: z.string().optional(),
  busId: z.string().optional(),
  busLicensePlate: z.string().max(32).optional(),
  checkpointId: z.string().optional(),
  checkpointName: z.string().max(120).optional(),
  category: z.string().min(2).max(100),
  categoryBn: z.string().max(100).optional().default(''),
  description: z.string().min(5).max(2000),
  photoUrl: z
    .string()
    .max(2048)
    .refine((val) => isValidHttpsPhotoUrl(val, getEnv().ALLOWED_PHOTO_HOSTS), {
      message: 'photoUrl must be a valid HTTPS URL from an allowed storage host',
    })
    .optional(),
});

export const updateComplaintStatusSchema = z.object({
  status: z.enum(['in_review', 'resolved']),
  resolutionNote: z.string().min(3).max(1000).optional(),
});

export const listComplaintsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(COMPLAINT_STATUSES).optional(),
  against: z.enum(COMPLAINT_AGAINST).optional(),
  company: z.string().optional(),
  routeId: z.string().optional(),
  search: z.string().optional(),
});

export const complaintIdParamSchema = z.object({
  id: z.string().min(1),
});

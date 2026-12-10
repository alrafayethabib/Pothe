import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { complaintSubmitRateLimit } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import * as complaintController from './complaint.controller';
import {
  complaintIdParamSchema,
  listComplaintsQuerySchema,
  submitComplaintSchema,
  updateComplaintStatusSchema,
} from './complaint.schema';

export const complaintsRouter = Router();

openApiRegistry.registerPath({
  method: 'post',
  path: '/complaints',
  summary: 'File complaint against checker, bus staff, or bus (passenger only)',
  tags: ['Complaints'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: submitComplaintSchema } } } },
  responses: { 201: { description: 'Complaint created' } },
});

complaintsRouter.post(
  '/',
  authenticate(),
  requireRole('passenger'),
  complaintSubmitRateLimit,
  validateRequest({ body: submitComplaintSchema }),
  complaintController.submitComplaint
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/complaints',
  summary: 'List complaints scoped by role (passenger own, owner fleet, government all)',
  tags: ['Complaints'],
  security: [{ bearerAuth: [] }],
  request: { query: listComplaintsQuerySchema },
  responses: { 200: { description: 'Paginated complaints' } },
});

complaintsRouter.get(
  '/',
  authenticate(),
  requireRole('passenger', 'bus_owner', 'government'),
  validateRequest({ query: listComplaintsQuerySchema }),
  complaintController.listComplaints
);

complaintsRouter.get(
  '/:id',
  authenticate(),
  requireRole('passenger', 'bus_owner', 'government'),
  validateRequest({ params: complaintIdParamSchema }),
  complaintController.getComplaintById
);

openApiRegistry.registerPath({
  method: 'patch',
  path: '/complaints/{id}/status',
  summary: 'Update complaint status (in_review / resolved) by government or target bus owner',
  tags: ['Complaints'],
  security: [{ bearerAuth: [] }],
  request: {
    params: complaintIdParamSchema,
    body: { content: { 'application/json': { schema: updateComplaintStatusSchema } } },
  },
  responses: { 200: { description: 'Complaint updated' } },
});

complaintsRouter.patch(
  '/:id/status',
  authenticate(),
  requireRole('government', 'bus_owner'),
  validateRequest({ params: complaintIdParamSchema, body: updateComplaintStatusSchema }),
  complaintController.updateComplaintStatus
);

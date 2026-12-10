import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import * as assignmentController from './assignment.controller';
import {
  assignmentIdParamSchema,
  createAssignmentSchema,
  listAssignmentsQuerySchema,
  updateAssignmentSchema,
} from './assignment.schema';

export const assignmentsRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/assignments/me',
  summary: 'Get active checker shift assignment',
  tags: ['Checker Assignments'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Active checker assignment' } },
});

assignmentsRouter.get(
  '/me',
  authenticate(),
  requireRole('checker'),
  assignmentController.getMyAssignment
);

assignmentsRouter.get(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ query: listAssignmentsQuerySchema }),
  assignmentController.listAssignments
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/assignments',
  summary: 'Create checker route/checkpoint assignment (government only)',
  tags: ['Checker Assignments'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createAssignmentSchema } } } },
  responses: { 201: { description: 'Assignment created' } },
});

assignmentsRouter.post(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ body: createAssignmentSchema }),
  assignmentController.createAssignment
);

assignmentsRouter.patch(
  '/:id',
  authenticate(),
  requireRole('government'),
  validateRequest({ params: assignmentIdParamSchema, body: updateAssignmentSchema }),
  assignmentController.updateAssignment
);

import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { authRateLimit } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import * as userController from './user.controller';
import {
  createStaffUserSchema,
  listUsersQuerySchema,
  sessionBodySchema,
  updateMeSchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from './user.schema';

export const authRouter = Router();
export const usersRouter = Router();

openApiRegistry.registerPath({
  method: 'post',
  path: '/auth/session',
  summary: 'Verify Firebase token and auto-provision passenger profile on first call',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Active user profile & role' } },
});

authRouter.post(
  '/session',
  authRateLimit,
  authenticate({ allowMissingRole: true }),
  validateRequest({ body: sessionBodySchema }),
  userController.postSession
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/users/me',
  summary: 'Get authenticated user profile',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Current user profile' } },
});

usersRouter.get('/me', authenticate(), userController.getMe);

openApiRegistry.registerPath({
  method: 'patch',
  path: '/users/me',
  summary: 'Update authenticated user profile',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: updateMeSchema } } } },
  responses: { 200: { description: 'Updated user profile' } },
});

usersRouter.patch(
  '/me',
  authenticate(),
  validateRequest({ body: updateMeSchema }),
  userController.patchMe
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/users',
  summary: 'Create checker, bus_owner, or government account (government only)',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createStaffUserSchema } } } },
  responses: { 201: { description: 'Account created in Firebase and MongoDB' } },
});

usersRouter.post(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ body: createStaffUserSchema }),
  userController.createUser
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/users',
  summary: 'List users (government only)',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  request: { query: listUsersQuerySchema },
  responses: { 200: { description: 'Paginated user list' } },
});

usersRouter.get(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ query: listUsersQuerySchema }),
  userController.listUsers
);

usersRouter.get(
  '/:id',
  authenticate(),
  requireRole('government'),
  validateRequest({ params: userIdParamSchema }),
  userController.getUserById
);

openApiRegistry.registerPath({
  method: 'patch',
  path: '/users/{id}/status',
  summary: 'Warn, suspend, or activate user account (government only)',
  tags: ['Auth & Users'],
  security: [{ bearerAuth: [] }],
  request: {
    params: userIdParamSchema,
    body: { content: { 'application/json': { schema: updateUserStatusSchema } } },
  },
  responses: { 200: { description: 'Updated account status' } },
});

usersRouter.patch(
  '/:id/status',
  authenticate(),
  requireRole('government'),
  validateRequest({ params: userIdParamSchema, body: updateUserStatusSchema }),
  userController.patchUserStatus
);

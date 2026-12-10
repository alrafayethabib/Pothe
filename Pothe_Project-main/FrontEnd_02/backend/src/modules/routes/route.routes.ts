import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import * as routeController from './route.controller';
import {
  createRouteSchema,
  listRoutesQuerySchema,
  routeIdParamSchema,
  updateRouteSchema,
} from './route.schema';

export const routesRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/routes',
  summary: 'List and search bus routes',
  tags: ['Routes & Checkpoints'],
  request: { query: listRoutesQuerySchema },
  responses: { 200: { description: 'Paginated routes' } },
});

routesRouter.get(
  '/',
  validateRequest({ query: listRoutesQuerySchema }),
  routeController.listRoutes
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/routes/{routeId}',
  summary: 'Get route detail with ordered checkpoints',
  tags: ['Routes & Checkpoints'],
  request: { params: routeIdParamSchema },
  responses: { 200: { description: 'Route detail' } },
});

routesRouter.get(
  '/:routeId',
  validateRequest({ params: routeIdParamSchema }),
  routeController.getRouteById
);

routesRouter.get(
  '/:routeId/checkpoints',
  validateRequest({ params: routeIdParamSchema }),
  routeController.getRouteCheckpoints
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/routes',
  summary: 'Create route with ordered checkpoints (government only)',
  tags: ['Routes & Checkpoints'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createRouteSchema } } } },
  responses: { 201: { description: 'Created route' } },
});

routesRouter.post(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ body: createRouteSchema }),
  routeController.createRoute
);

routesRouter.patch(
  '/:routeId',
  authenticate(),
  requireRole('government'),
  validateRequest({ params: routeIdParamSchema, body: updateRouteSchema }),
  routeController.updateRoute
);

routesRouter.delete(
  '/:routeId',
  authenticate(),
  requireRole('government'),
  validateRequest({ params: routeIdParamSchema }),
  routeController.deleteRoute
);

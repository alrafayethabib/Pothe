import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import * as busController from './bus.controller';
import {
  busIdParamSchema,
  createBusSchema,
  listBusesQuerySchema,
  updateBusSchema,
} from './bus.schema';

export const busesRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/buses',
  summary: 'List buses scoped by role/ownership',
  tags: ['Buses'],
  security: [{ bearerAuth: [] }],
  request: { query: listBusesQuerySchema },
  responses: { 200: { description: 'Paginated bus inventory' } },
});

busesRouter.get(
  '/',
  authenticate(),
  requireRole('government', 'bus_owner', 'checker'),
  validateRequest({ query: listBusesQuerySchema }),
  busController.listBuses
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/buses/{busId}',
  summary: 'Get bus detail, latest estimated position, and route',
  tags: ['Buses'],
  request: { params: busIdParamSchema },
  responses: { 200: { description: 'Bus detail' } },
});

busesRouter.get(
  '/:busId',
  authenticate({ optional: true }),
  validateRequest({ params: busIdParamSchema }),
  busController.getBusDetail
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/buses',
  summary: 'Register a new bus (government only)',
  tags: ['Buses'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: createBusSchema } } } },
  responses: { 201: { description: 'Bus registered' } },
});

busesRouter.post(
  '/',
  authenticate(),
  requireRole('government'),
  validateRequest({ body: createBusSchema }),
  busController.createBus
);

busesRouter.patch(
  '/:busId',
  authenticate(),
  requireRole('government', 'bus_owner'),
  validateRequest({ params: busIdParamSchema, body: updateBusSchema }),
  busController.updateBus
);

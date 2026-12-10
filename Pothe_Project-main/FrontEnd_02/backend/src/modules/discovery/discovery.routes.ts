import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { validateRequest } from '../../middleware/validate';
import * as discoveryController from './discovery.controller';
import { busesBehindQuerySchema, recommendedRoutesQuerySchema } from './discovery.schema';

export const discoveryRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/discovery/buses-behind',
  summary: 'Discover buses behind passenger with probability tiers and ETA',
  tags: ['Passenger Discovery'],
  request: { query: busesBehindQuerySchema },
  responses: { 200: { description: 'Most likely and less likely approaching buses' } },
});

discoveryRouter.get(
  '/buses-behind',
  validateRequest({ query: busesBehindQuerySchema }),
  discoveryController.getBusesBehind
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/discovery/recommended-routes',
  summary: 'Recommend routes ranked by distance and traffic',
  tags: ['Passenger Discovery'],
  request: { query: recommendedRoutesQuerySchema },
  responses: { 200: { description: 'Ranked matching routes' } },
});

discoveryRouter.get(
  '/recommended-routes',
  validateRequest({ query: recommendedRoutesQuerySchema }),
  discoveryController.getRecommendedRoutes
);

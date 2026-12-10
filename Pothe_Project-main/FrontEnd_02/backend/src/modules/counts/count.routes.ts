import { Router } from 'express';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { countSubmitRateLimit } from '../../middleware/rateLimit';
import { validateRequest } from '../../middleware/validate';
import * as countController from './count.controller';
import {
  correctCountSchema,
  countIdParamSchema,
  listCountsQuerySchema,
  offlineSyncSchema,
  submitCountSchema,
  voidCountSchema,
} from './count.schema';

export const countsRouter = Router();

openApiRegistry.registerPath({
  method: 'post',
  path: '/counts',
  summary: 'Submit sitting & standing passenger counts for a bus at assigned checkpoint',
  tags: ['Passenger Counts'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: submitCountSchema } } } },
  responses: { 201: { description: 'Count entry recorded' } },
});

countsRouter.post(
  '/',
  authenticate(),
  requireRole('checker'),
  countSubmitRateLimit,
  validateRequest({ body: submitCountSchema }),
  countController.submitCount
);

countsRouter.post(
  '/sync',
  authenticate(),
  requireRole('checker'),
  countSubmitRateLimit,
  validateRequest({ body: offlineSyncSchema }),
  countController.syncOffline
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/counts',
  summary: 'List checker count feed / history (role-scoped)',
  tags: ['Passenger Counts'],
  request: { query: listCountsQuerySchema },
  responses: { 200: { description: 'Paginated count entries' } },
});

countsRouter.get(
  '/',
  authenticate({ optional: true }),
  validateRequest({ query: listCountsQuerySchema }),
  countController.listCounts
);

countsRouter.get(
  '/:entryId',
  authenticate(),
  validateRequest({ params: countIdParamSchema }),
  countController.getCountById
);

openApiRegistry.registerPath({
  method: 'patch',
  path: '/counts/{entryId}',
  summary: 'Correct count entry (submitting checker inside grace window, or government after)',
  tags: ['Passenger Counts'],
  security: [{ bearerAuth: [] }],
  request: {
    params: countIdParamSchema,
    body: { content: { 'application/json': { schema: correctCountSchema } } },
  },
  responses: { 200: { description: 'Corrected entry' } },
});

countsRouter.patch(
  '/:entryId',
  authenticate(),
  requireRole('checker', 'government'),
  validateRequest({ params: countIdParamSchema, body: correctCountSchema }),
  countController.correctCount
);

countsRouter.post(
  '/:entryId/void',
  authenticate(),
  requireRole('checker', 'government'),
  validateRequest({ params: countIdParamSchema, body: voidCountSchema }),
  countController.voidCount
);

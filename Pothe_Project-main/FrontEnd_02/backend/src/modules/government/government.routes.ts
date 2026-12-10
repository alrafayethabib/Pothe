import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { sendPaginated, sendSuccess } from '../../lib/errors';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import {
  auditLogsQuerySchema,
  demandReportQuerySchema,
  exportReportQuerySchema,
  govAlertSchema,
} from './government.schema';
import * as govService from './government.service';

export const governmentRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/government/overview',
  summary: 'System-wide overview KPIs, live feed, and bottlenecks (government only)',
  tags: ['Government'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Government overview' } },
});

governmentRouter.get(
  '/overview',
  authenticate(),
  requireRole('government'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await govService.getGovernmentOverview();
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  }
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/government/reports/demand',
  summary: 'Route & checkpoint demand reports (weekly, monthly, six_monthly, yearly)',
  tags: ['Government'],
  security: [{ bearerAuth: [] }],
  request: { query: demandReportQuerySchema },
  responses: { 200: { description: 'Aggregated demand report' } },
});

governmentRouter.get(
  '/reports/demand',
  authenticate(),
  requireRole('government'),
  validateRequest({ query: demandReportQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await govService.getDemandReports(req.query as never);
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  }
);

governmentRouter.get(
  '/reports/complaints',
  authenticate(),
  requireRole('government'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await govService.getComplaintReports();
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  }
);

governmentRouter.get(
  '/operators',
  authenticate(),
  requireRole('government'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await govService.getOperatorOverview();
      sendSuccess(req, res, data);
    } catch (err) {
      next(err);
    }
  }
);

governmentRouter.get(
  '/audit-logs',
  authenticate(),
  requireRole('government'),
  validateRequest({ query: auditLogsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { items, pagination } = await govService.getAuditLogs(req.query as never);
      sendPaginated(req, res, items, pagination);
    } catch (err) {
      next(err);
    }
  }
);

governmentRouter.get(
  '/reports/export',
  authenticate(),
  requireRole('government', 'bus_owner'),
  validateRequest({ query: exportReportQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const exported = await govService.exportReport(req.user!, req.query as never);
      if (exported.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="pothe-report.csv"');
        res.status(200).send(exported.content);
        return;
      }
      sendSuccess(req, res, exported.content);
    } catch (err) {
      next(err);
    }
  }
);

governmentRouter.post(
  '/alerts',
  authenticate(),
  requireRole('government'),
  validateRequest({ body: govAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await govService.publishRouteAlert(req.body);
      sendSuccess(req, res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

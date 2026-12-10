import crypto from 'crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { getEnv } from './config/env';
import { AppError, sendSuccess } from './lib/errors';
import { buildOpenApiDocument, renderSwaggerUiHtml } from './lib/openapi';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { generalRateLimit } from './middleware/rateLimit';
import { httpLoggerMiddleware, requestIdMiddleware } from './middleware/requestContext';
import { assignmentsRouter } from './modules/assignments/assignment.routes';
import { busesRouter } from './modules/buses/bus.routes';
import { complaintsRouter } from './modules/complaints/complaint.routes';
import { countsRouter } from './modules/counts/count.routes';
import { devicesRouter } from './modules/devices/device.routes';
import { discoveryRouter } from './modules/discovery/discovery.routes';
import { governmentRouter } from './modules/government/government.routes';
import { runScheduledReportAggregation } from './modules/government/government.service';
import {
  notificationsRouter,
  routeSubscriptionsRouter,
} from './modules/notifications/notification.routes';
import { ownerRouter } from './modules/owner/owner.routes';
import { routesRouter } from './modules/routes/route.routes';
import { authRouter, usersRouter } from './modules/users/user.routes';

export function createApp() {
  const env = getEnv();
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(httpLoggerMiddleware);

  // Relax CSP slightly on /api/docs so Swagger UI CDN assets load cleanly
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/docs') {
      return helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
            imgSrc: ["'self'", 'data:', 'https://unpkg.com'],
          },
        },
      })(req, res, next);
    }
    return helmet()(req, res, next);
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.CORS_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'FORBIDDEN', 'Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(generalRateLimit);

  // Health check endpoint (verifies DB connectivity)
  app.get('/api/health', async (req: Request, res: Response) => {
    const readyState = mongoose.connection.readyState;
    let dbOk = false;
    if (readyState === 1 && mongoose.connection.db) {
      try {
        await mongoose.connection.db.admin().ping();
        dbOk = true;
      } catch {
        dbOk = false;
      }
    }

    const status = dbOk ? 200 : 503;
    res.status(status).json({
      success: dbOk,
      data: {
        status: dbOk ? 'ok' : 'degraded',
        database: dbOk ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
      requestId: req.requestId ?? 'unknown',
    });
  });

  // OpenAPI JSON + Swagger UI
  app.get('/api/docs/openapi.json', (_req: Request, res: Response) => {
    res.status(200).json(buildOpenApiDocument());
  });

  app.get('/api/docs', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(renderSwaggerUiHtml('/api/docs/openapi.json'));
  });

  // Vercel Cron endpoint for report aggregation
  app.all(
    '/api/cron/aggregate-reports',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const secret = env.CRON_SECRET;
        const authHeader = req.headers.authorization || '';
        const expected = `Bearer ${secret}`;
        const providedBuf = Buffer.from(authHeader);
        const expectedBuf = Buffer.from(expected);

        if (
          !secret ||
          providedBuf.length !== expectedBuf.length ||
          !crypto.timingSafeEqual(providedBuf, expectedBuf)
        ) {
          return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or missing CRON_SECRET'));
        }

        const summary = await runScheduledReportAggregation();
        sendSuccess(req, res, { aggregated: summary });
      } catch (err) {
        next(err);
      }
    }
  );

  // Mount versioned REST API v1 modules (Modules 1 to 11)
  const v1 = express.Router();
  v1.use('/auth', authRouter);
  v1.use('/users', usersRouter);
  v1.use('/routes', routesRouter);
  v1.use('/buses', busesRouter);
  v1.use('/assignments', assignmentsRouter);
  v1.use('/counts', countsRouter);
  v1.use('/discovery', discoveryRouter);
  v1.use('/complaints', complaintsRouter);
  v1.use('/owner', ownerRouter);
  v1.use('/government', governmentRouter);
  v1.use('/devices', devicesRouter);
  v1.use('/notifications', notificationsRouter);
  v1.use('/route-subscriptions', routeSubscriptionsRouter);

  app.use('/api/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

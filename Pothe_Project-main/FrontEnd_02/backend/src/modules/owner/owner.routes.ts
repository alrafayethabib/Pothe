import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import { AppError, sendPaginated, sendSuccess } from '../../lib/errors';
import { formatTimeAgo } from '../../lib/geo';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import {
  BusLatestStatusModel,
  BusModel,
  NotificationModel,
  PassengerCountModel,
  RouteSubscriptionModel,
} from '../../models';
import { getBusDetail } from '../buses/bus.service';
import { listComplaintsQuerySchema } from '../complaints/complaint.schema';
import { listComplaints } from '../complaints/complaint.service';
import { formatCountDto } from '../counts/count.service';

export const ownerRouter = Router();

const ownerBusParamSchema = z.object({ busId: z.string().min(1) });
const ownerAlertSchema = z.object({
  routeId: z.string().min(1),
  title: z.string().min(3).max(120),
  titleBn: z.string().min(3).max(120).optional(),
  message: z.string().min(5).max(500),
  messageBn: z.string().min(5).max(500).optional(),
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/owner/fleet',
  summary: 'Get owner fleet status, latest observations, and KPIs',
  tags: ['Bus Owner'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Owner fleet overview' } },
});

ownerRouter.get(
  '/fleet',
  authenticate(),
  requireRole('bus_owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerId = req.user!.uid;
      const [buses, latestStatuses] = await Promise.all([
        BusModel.find({ ownerId }).sort({ plate: 1 }).lean(),
        BusLatestStatusModel.find({ ownerId }).lean(),
      ]);

      const latestMap = new Map(latestStatuses.map((s) => [s.busId, s]));
      const activeBuses = buses.filter((b) => b.status === 'active');
      let sumUtilization = 0;
      let obsCount = 0;
      let anomalyCount = 0;

      const vehicles = buses.map((b) => {
        const obs = latestMap.get(b.code);
        if (obs) {
          const util = Math.round((obs.total / b.capacity.total) * 100);
          sumUtilization += util;
          obsCount += 1;
          if (obs.anomaly) anomalyCount += 1;
        }
        return {
          id: b.code,
          licensePlate: b.plate,
          company: b.company,
          companyBn: b.companyBn,
          routeId: b.routeId,
          seatingCapacity: b.capacity.sitting,
          standingCapacity: b.capacity.standing,
          totalCapacity: b.capacity.total,
          driverName: b.driverName,
          status: b.status,
          latestStatus: obs
            ? {
                checkpointId: obs.lastCheckpointId,
                checkpointName: obs.lastCheckpointName,
                sittingCount: obs.sitting,
                standingCount: obs.standing,
                crowdStatus: obs.crowdLevel,
                anomaly: obs.anomaly,
                lastUpdatedAgo: formatTimeAgo(new Date(obs.recordedAt)),
                recordedAt: obs.recordedAt,
              }
            : null,
        };
      });

      const todayStart = new Date();
      todayStart.setUTCHours(0, 0, 0, 0);
      const todayAgg = await PassengerCountModel.aggregate<{ totalPassengers: number }>([
        {
          $match: {
            ownerId,
            status: { $ne: 'voided' },
            recordedAt: { $gte: todayStart },
          },
        },
        { $group: { _id: null, totalPassengers: { $sum: '$total' } } },
      ]);

      sendSuccess(req, res, {
        kpis: {
          activeInOperation: activeBuses.length,
          totalFleet: buses.length,
          dailyCommuters: todayAgg[0]?.totalPassengers ?? 0,
          avgUtilizationPercent: obsCount > 0 ? Math.round(sumUtilization / obsCount) : 0,
          anomalyCount,
        },
        vehicles,
      });
    } catch (err) {
      next(err);
    }
  }
);

ownerRouter.get(
  '/buses/:busId',
  authenticate(),
  requireRole('bus_owner'),
  validateRequest({ params: ownerBusParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = await getBusDetail(String(req.params.busId), req.user!);
      const entries = await PassengerCountModel.find({
        busId: detail.bus.id,
        ownerId: req.user!.uid,
      })
        .sort({ recordedAt: -1 })
        .limit(30)
        .lean();

      sendSuccess(req, res, {
        ...detail,
        entries: entries.map((e) => formatCountDto(e)),
      });
    } catch (err) {
      next(err);
    }
  }
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/owner/demand',
  summary: 'Get hourly demand trends scoped to owner fleet',
  tags: ['Bus Owner'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Owner demand metrics' } },
});

ownerRouter.get(
  '/demand',
  authenticate(),
  requireRole('bus_owner'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ownerId = req.user!.uid;
      const hourly = await PassengerCountModel.aggregate<{
        _id: { checkpointName: string; hour: number };
        avgSitting: number;
        avgStanding: number;
        totalPassengers: number;
        avgUtilization: number;
      }>([
        { $match: { ownerId, status: { $ne: 'voided' } } },
        {
          $group: {
            _id: {
              checkpointName: '$checkpointName',
              hour: { $hour: '$recordedAt' },
            },
            avgSitting: { $avg: '$sitting' },
            avgStanding: { $avg: '$standing' },
            totalPassengers: { $sum: '$total' },
            avgUtilization: { $avg: '$capacityPercent' },
          },
        },
        { $sort: { '_id.hour': 1 } },
      ]);

      const hourlyDemand = hourly.map((h) => ({
        checkpointName: h._id.checkpointName,
        hour: `${String(h._id.hour).padStart(2, '0')}:00`,
        avgSitting: Math.round(h.avgSitting),
        avgStanding: Math.round(h.avgStanding),
        totalPassengers: h.totalPassengers,
        capacityUtilization: Math.round(h.avgUtilization),
      }));

      sendSuccess(req, res, { hourlyDemand });
    } catch (err) {
      next(err);
    }
  }
);

ownerRouter.get(
  '/complaints',
  authenticate(),
  requireRole('bus_owner'),
  validateRequest({ query: listComplaintsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { items, pagination } = await listComplaints(req.user!, req.query as never);
      sendPaginated(req, res, items, pagination);
    } catch (err) {
      next(err);
    }
  }
);

ownerRouter.post(
  '/alerts',
  authenticate(),
  requireRole('bus_owner'),
  validateRequest({ body: ownerAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { routeId, title, titleBn, message, messageBn } = req.body;
      const ownsBusOnRoute = await BusModel.exists({ ownerId: req.user!.uid, routeId });
      if (!ownsBusOnRoute) {
        return next(new AppError(403, 'FORBIDDEN', 'Owner has no buses registered on this route'));
      }

      const subs = await RouteSubscriptionModel.find({ routeId, isEnabled: true }).lean();
      if (subs.length === 0) {
        return sendSuccess(req, res, { createdCount: 0 });
      }

      const docs = subs.map((s) => ({
        notificationId: `notif-${crypto.randomUUID().slice(0, 10)}`,
        userId: s.userId,
        type: 'system_alert' as const,
        title,
        titleBn: titleBn ?? title,
        message,
        messageBn: messageBn ?? message,
        isUnread: true,
        routeId,
      }));
      await NotificationModel.insertMany(docs);

      sendSuccess(req, res, { createdCount: docs.length }, 201);
    } catch (err) {
      next(err);
    }
  }
);

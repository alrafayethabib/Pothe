import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { AppError, sendPaginated, sendSuccess } from '../../lib/errors';
import { formatTimeAgo } from '../../lib/geo';
import { openApiRegistry } from '../../lib/openapi';
import { buildPaginationMeta } from '../../lib/pagination';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { NotificationModel, RouteModel, RouteSubscriptionModel } from '../../models';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  routeSubParamSchema,
  subscribeRouteSchema,
} from './notification.schema';

export const notificationsRouter = Router();
export const routeSubscriptionsRouter = Router();

openApiRegistry.registerPath({
  method: 'get',
  path: '/notifications',
  summary: 'List in-app notifications for authenticated user',
  tags: ['Notifications & Subscriptions'],
  security: [{ bearerAuth: [] }],
  request: { query: listNotificationsQuerySchema },
  responses: { 200: { description: 'Paginated notifications' } },
});

notificationsRouter.get(
  '/',
  authenticate(),
  validateRequest({ query: listNotificationsQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit, unreadOnly } = req.query as unknown as {
        page: number;
        limit: number;
        unreadOnly?: boolean;
      };
      const filter: Record<string, unknown> = { userId: req.user!.uid };
      if (unreadOnly) filter.isUnread = true;

      const [items, total] = await Promise.all([
        NotificationModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        NotificationModel.countDocuments(filter),
      ]);

      const formatted = items.map((n) => ({
        id: n.notificationId,
        type: n.type,
        title: n.title,
        titleBn: n.titleBn,
        message: n.message,
        messageBn: n.messageBn,
        timeAgo: n.createdAt ? formatTimeAgo(new Date(n.createdAt)) : 'Just now',
        timeAgoBn: n.createdAt ? formatTimeAgo(new Date(n.createdAt)) : 'Just now',
        isUnread: n.isUnread,
        etaPill: n.etaPill,
        busId: n.busId,
        routeId: n.routeId,
        complaintId: n.complaintId,
      }));

      sendPaginated(req, res, formatted, buildPaginationMeta(page, limit, total));
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.patch(
  '/:id/read',
  authenticate(),
  validateRequest({ params: notificationIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await NotificationModel.findOneAndUpdate(
        { notificationId: req.params.id, userId: req.user!.uid },
        { $set: { isUnread: false } },
        { new: true }
      ).lean();

      if (!updated) {
        return next(new AppError(404, 'NOT_FOUND', 'Notification not found'));
      }

      sendSuccess(req, res, { id: updated.notificationId, isUnread: updated.isUnread });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post(
  '/read-all',
  authenticate(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await NotificationModel.updateMany(
        { userId: req.user!.uid, isUnread: true },
        { $set: { isUnread: false } }
      );
      sendSuccess(req, res, { modifiedCount: result.modifiedCount });
    } catch (err) {
      next(err);
    }
  }
);

openApiRegistry.registerPath({
  method: 'get',
  path: '/route-subscriptions',
  summary: 'List route alert subscriptions for authenticated user',
  tags: ['Notifications & Subscriptions'],
  security: [{ bearerAuth: [] }],
  responses: { 200: { description: 'Route alert subscriptions' } },
});

routeSubscriptionsRouter.get(
  '/',
  authenticate(),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const subs = await RouteSubscriptionModel.find({ userId: req.user!.uid })
        .sort({ createdAt: -1 })
        .lean();
      sendSuccess(
        req,
        res,
        subs.map((s) => ({
          routeId: s.routeId,
          routeName: s.routeName,
          routeNameBn: s.routeNameBn,
          isEnabled: s.isEnabled,
        }))
      );
    } catch (err) {
      next(err);
    }
  }
);

openApiRegistry.registerPath({
  method: 'post',
  path: '/route-subscriptions',
  summary: 'Subscribe or update route alert preference',
  tags: ['Notifications & Subscriptions'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: subscribeRouteSchema } } } },
  responses: { 200: { description: 'Subscription saved' } },
});

routeSubscriptionsRouter.post(
  '/',
  authenticate(),
  validateRequest({ body: subscribeRouteSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { routeId, isEnabled } = req.body;
      const route = await RouteModel.findOne({ code: routeId }).lean();
      if (!route) {
        return next(new AppError(404, 'NOT_FOUND', `Route '${routeId}' not found`));
      }

      const doc = await RouteSubscriptionModel.findOneAndUpdate(
        { userId: req.user!.uid, routeId },
        {
          $set: {
            userId: req.user!.uid,
            routeId: route.code,
            routeName: route.name,
            routeNameBn: route.nameBn,
            isEnabled,
          },
        },
        { upsert: true, new: true }
      ).lean();

      sendSuccess(req, res, {
        routeId: doc.routeId,
        routeName: doc.routeName,
        routeNameBn: doc.routeNameBn,
        isEnabled: doc.isEnabled,
      });
    } catch (err) {
      next(err);
    }
  }
);

routeSubscriptionsRouter.delete(
  '/:routeId',
  authenticate(),
  validateRequest({ params: routeSubParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await RouteSubscriptionModel.deleteOne({
        userId: req.user!.uid,
        routeId: req.params.routeId,
      });
      if (result.deletedCount === 0) {
        return next(new AppError(404, 'NOT_FOUND', 'Route subscription not found'));
      }
      sendSuccess(req, res, { routeId: req.params.routeId, deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

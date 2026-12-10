import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { sendSuccess } from '../../lib/errors';
import { openApiRegistry } from '../../lib/openapi';
import { authenticate } from '../../middleware/auth';
import { validateRequest } from '../../middleware/validate';
import { DeviceTokenModel } from '../../models';
import { deleteDeviceTokenSchema, upsertDeviceTokenSchema } from './device.schema';

export const devicesRouter = Router();

openApiRegistry.registerPath({
  method: 'post',
  path: '/devices/token',
  summary: 'Register or refresh device push token (storage only)',
  tags: ['Device Tokens'],
  security: [{ bearerAuth: [] }],
  request: { body: { content: { 'application/json': { schema: upsertDeviceTokenSchema } } } },
  responses: { 200: { description: 'Device token stored' } },
});

devicesRouter.post(
  '/token',
  authenticate(),
  validateRequest({ body: upsertDeviceTokenSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token, platform, deviceId, app } = req.body;
      const doc = await DeviceTokenModel.findOneAndUpdate(
        { token },
        {
          $set: {
            userId: req.user!.uid,
            token,
            platform,
            deviceId,
            app,
            lastSeenAt: new Date(),
          },
        },
        { upsert: true, new: true }
      ).lean();

      sendSuccess(req, res, {
        userId: doc.userId,
        platform: doc.platform,
        deviceId: doc.deviceId,
        app: doc.app,
        lastSeenAt: doc.lastSeenAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

devicesRouter.delete(
  '/token',
  authenticate(),
  validateRequest({ body: deleteDeviceTokenSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { token, deviceId } = req.body;
      const result = await DeviceTokenModel.deleteMany({
        userId: req.user!.uid,
        ...(token ? { token } : {}),
        ...(deviceId ? { deviceId } : {}),
      });
      sendSuccess(req, res, { deletedCount: result.deletedCount });
    } catch (err) {
      next(err);
    }
  }
);

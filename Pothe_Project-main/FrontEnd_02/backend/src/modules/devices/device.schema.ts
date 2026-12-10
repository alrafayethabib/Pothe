import { z } from 'zod';
import { DEVICE_APPS, DEVICE_PLATFORMS } from '../../config/constants';

export const upsertDeviceTokenSchema = z.object({
  token: z.string().min(10).max(1024),
  platform: z.enum(DEVICE_PLATFORMS),
  deviceId: z.string().min(2).max(256),
  app: z.enum(DEVICE_APPS),
});

export const deleteDeviceTokenSchema = z
  .object({
    token: z.string().min(10).max(1024).optional(),
    deviceId: z.string().min(2).max(256).optional(),
  })
  .refine((d) => Boolean(d.token || d.deviceId), {
    message: 'Either token or deviceId is required',
  });

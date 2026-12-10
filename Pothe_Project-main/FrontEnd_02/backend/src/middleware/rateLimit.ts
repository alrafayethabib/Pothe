import type { NextFunction, Request, Response } from 'express';
import mongoose, { Schema, type Model } from 'mongoose';
import { AppError } from '../lib/errors';

interface IRateLimitBucket {
  key: string;
  count: number;
  expiresAt: Date;
}

const rateLimitSchema = new Schema<IRateLimitBucket>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 1 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: 'rateLimits', versionKey: false }
);

const RateLimitModel: Model<IRateLimitBucket> =
  mongoose.models.RateLimitBucket ||
  mongoose.model<IRateLimitBucket>('RateLimitBucket', rateLimitSchema);

export interface RateLimitOptions {
  prefix: string;
  windowSeconds: number;
  maxRequests: number;
  keyBy?: 'ip' | 'userOrIp';
}

export function createMongoRateLimiter(options: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (process.env.NODE_ENV === 'test' && req.headers['x-enable-rate-limit'] !== 'true') {
      return next();
    }

    try {
      const uid = (req as Request & { user?: { uid?: string } }).user?.uid;
      const clientIp =
        (typeof req.headers['x-forwarded-for'] === 'string'
          ? req.headers['x-forwarded-for'].split(',')[0].trim()
          : req.ip) || 'unknown';
      const identifier = options.keyBy === 'userOrIp' && uid ? `u:${uid}` : `ip:${clientIp}`;
      const windowBucket = Math.floor(Date.now() / (options.windowSeconds * 1000));
      const key = `${options.prefix}:${identifier}:${windowBucket}`;
      const expiresAt = new Date((windowBucket + 1) * options.windowSeconds * 1000 + 5000);

      const doc = await RateLimitModel.findOneAndUpdate(
        { key },
        {
          $inc: { count: 1 },
          $setOnInsert: { expiresAt },
        },
        { upsert: true, new: true }
      ).lean();

      const count = doc?.count ?? 1;
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - count)));

      if (count > options.maxRequests) {
        return next(
          new AppError(
            429,
            'RATE_LIMITED',
            `Too many requests. Please try again after ${options.windowSeconds} seconds.`
          )
        );
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const generalRateLimit = createMongoRateLimiter({
  prefix: 'gen',
  windowSeconds: 60,
  maxRequests: 120,
  keyBy: 'ip',
});

export const authRateLimit = createMongoRateLimiter({
  prefix: 'auth',
  windowSeconds: 60,
  maxRequests: 20,
  keyBy: 'ip',
});

export const countSubmitRateLimit = createMongoRateLimiter({
  prefix: 'count',
  windowSeconds: 60,
  maxRequests: 30,
  keyBy: 'userOrIp',
});

export const complaintSubmitRateLimit = createMongoRateLimiter({
  prefix: 'complaint',
  windowSeconds: 300,
  maxRequests: 10,
  keyBy: 'userOrIp',
});

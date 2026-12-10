import mongoose, { Schema, type Model } from 'mongoose';
import {
  DIRECTIONS,
  NOTIFICATION_TYPES,
  type Direction,
  type NotificationType,
} from '../config/constants';

export interface INotification {
  notificationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  titleBn: string;
  message: string;
  messageBn: string;
  isUnread: boolean;
  etaPill?: string;
  busId?: string;
  routeId?: string;
  complaintId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    notificationId: { type: String, required: true },
    userId: { type: String, required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true },
    titleBn: { type: String, required: true },
    message: { type: String, required: true },
    messageBn: { type: String, required: true },
    isUnread: { type: Boolean, default: true },
    etaPill: { type: String },
    busId: { type: String },
    routeId: { type: String },
    complaintId: { type: String },
  },
  { collection: 'notifications', timestamps: true, versionKey: false }
);

notificationSchema.index({ notificationId: 1 }, { unique: true });
notificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', notificationSchema);

export interface IRouteSubscription {
  userId: string;
  routeId: string;
  routeName: string;
  routeNameBn: string;
  isEnabled: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const routeSubscriptionSchema = new Schema<IRouteSubscription>(
  {
    userId: { type: String, required: true },
    routeId: { type: String, required: true },
    routeName: { type: String, required: true },
    routeNameBn: { type: String, required: true },
    isEnabled: { type: Boolean, default: true },
  },
  { collection: 'routeSubscriptions', timestamps: true, versionKey: false }
);

routeSubscriptionSchema.index({ userId: 1, routeId: 1 }, { unique: true });

export const RouteSubscriptionModel: Model<IRouteSubscription> =
  mongoose.models.RouteSubscription ||
  mongoose.model<IRouteSubscription>('RouteSubscription', routeSubscriptionSchema);

export interface IIdempotencyRecord {
  key: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  expiresAt: Date;
}

const idempotencySchema = new Schema<IIdempotencyRecord>(
  {
    key: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'idempotencyKeys', versionKey: false }
);

idempotencySchema.index({ key: 1 }, { unique: true });
idempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyModel: Model<IIdempotencyRecord> =
  mongoose.models.IdempotencyRecord ||
  mongoose.model<IIdempotencyRecord>('IdempotencyRecord', idempotencySchema);

export interface IEtaCache {
  cacheKey: string;
  routeId: string;
  fromCheckpointId: string;
  toCheckpointId: string;
  direction: Direction;
  durationSeconds: number;
  distanceMeters: number;
  source: 'google_maps' | 'historical_fallback';
  expiresAt: Date;
}

const etaCacheSchema = new Schema<IEtaCache>(
  {
    cacheKey: { type: String, required: true },
    routeId: { type: String, required: true },
    fromCheckpointId: { type: String, required: true },
    toCheckpointId: { type: String, required: true },
    direction: { type: String, enum: DIRECTIONS, required: true },
    durationSeconds: { type: Number, required: true, min: 0 },
    distanceMeters: { type: Number, required: true, min: 0 },
    source: { type: String, enum: ['google_maps', 'historical_fallback'], required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'etaCache', versionKey: false }
);

etaCacheSchema.index({ cacheKey: 1 }, { unique: true });
etaCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EtaCacheModel: Model<IEtaCache> =
  mongoose.models.EtaCache || mongoose.model<IEtaCache>('EtaCache', etaCacheSchema);

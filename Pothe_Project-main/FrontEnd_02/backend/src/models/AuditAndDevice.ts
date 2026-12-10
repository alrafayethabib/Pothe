import mongoose, { Schema, type Model } from 'mongoose';
import {
  DEVICE_APPS,
  DEVICE_PLATFORMS,
  USER_ROLES,
  type DeviceApp,
  type DevicePlatform,
  type UserRole,
} from '../config/constants';

export interface IDeviceToken {
  userId: string;
  token: string;
  platform: DevicePlatform;
  deviceId: string;
  app: DeviceApp;
  lastSeenAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const deviceTokenSchema = new Schema<IDeviceToken>(
  {
    userId: { type: String, required: true, trim: true },
    token: { type: String, required: true, trim: true },
    platform: { type: String, enum: DEVICE_PLATFORMS, required: true },
    deviceId: { type: String, required: true, trim: true },
    app: { type: String, enum: DEVICE_APPS, required: true },
    lastSeenAt: { type: Date, required: true, default: Date.now },
  },
  {
    collection: 'deviceTokens',
    timestamps: true,
    versionKey: false,
  }
);

deviceTokenSchema.index({ token: 1 }, { unique: true });
deviceTokenSchema.index({ userId: 1, deviceId: 1 });

export const DeviceTokenModel: Model<IDeviceToken> =
  mongoose.models.DeviceToken || mongoose.model<IDeviceToken>('DeviceToken', deviceTokenSchema);

export interface IAuditLog {
  action:
    | 'count_created'
    | 'count_corrected'
    | 'count_voided'
    | 'count_anomaly'
    | 'complaint_status_changed'
    | 'user_created'
    | 'user_status_changed';
  actorUid: string;
  actorRole: UserRole;
  entityType: 'count' | 'complaint' | 'user';
  entityId: string;
  beforeSummary?: Record<string, unknown>;
  afterSummary?: Record<string, unknown>;
  reason?: string;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'count_created',
        'count_corrected',
        'count_voided',
        'count_anomaly',
        'complaint_status_changed',
        'user_created',
        'user_status_changed',
      ],
    },
    actorUid: { type: String, required: true, trim: true },
    actorRole: { type: String, enum: USER_ROLES, required: true },
    entityType: { type: String, enum: ['count', 'complaint', 'user'], required: true },
    entityId: { type: String, required: true, trim: true },
    beforeSummary: { type: Schema.Types.Mixed },
    afterSummary: { type: Schema.Types.Mixed },
    reason: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    collection: 'auditLogs',
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actorUid: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

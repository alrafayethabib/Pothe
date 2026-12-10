import mongoose, { Schema, type Model } from 'mongoose';
import {
  COUNT_STATUSES,
  DIRECTIONS,
  USER_ROLES,
  type CountStatus,
  type Direction,
  type UserRole,
} from '../config/constants';
import type { IGeoPoint } from './Checkpoint';

export interface IPassengerCount {
  entryId: string;
  busId: string;
  plate: string;
  company: string;
  companyBn: string;
  ownerId: string;
  routeId: string;
  checkpointId: string;
  checkpointName: string;
  checkpointNameBn: string;
  checkerId: string;
  direction: Direction;
  tripId: string;
  sitting: number;
  standing: number;
  total: number;
  capacityPercent: number;
  anomaly: boolean;
  anomalyReason?: string;
  status: CountStatus;
  recordedAt: Date;
  syncedAt?: Date;
  graceExpiresAt: Date;
  location: IGeoPoint;
  distanceMeters: number;
  geofenceVerified: boolean;
  originalSitting?: number;
  originalStanding?: number;
  correctionReason?: string;
  correctedByUid?: string;
  correctedByRole?: UserRole;
  voidedByUid?: string;
  idempotencyKey?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const locationSchema = new Schema<IGeoPoint>(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);

const passengerCountSchema = new Schema<IPassengerCount>(
  {
    entryId: { type: String, required: true, trim: true },
    busId: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    companyBn: { type: String, required: true, trim: true },
    ownerId: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true },
    checkpointId: { type: String, required: true, trim: true },
    checkpointName: { type: String, required: true, trim: true },
    checkpointNameBn: { type: String, required: true, trim: true },
    checkerId: { type: String, required: true, trim: true },
    direction: { type: String, enum: DIRECTIONS, default: 'up' },
    tripId: { type: String, required: true, trim: true },
    sitting: { type: Number, required: true, min: 0 },
    standing: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    capacityPercent: { type: Number, required: true, min: 0 },
    anomaly: { type: Boolean, default: false },
    anomalyReason: { type: String },
    status: { type: String, enum: COUNT_STATUSES, default: 'saved' },
    recordedAt: { type: Date, required: true },
    syncedAt: { type: Date },
    graceExpiresAt: { type: Date, required: true },
    location: { type: locationSchema, required: true },
    distanceMeters: { type: Number, required: true, min: 0 },
    geofenceVerified: { type: Boolean, required: true, default: true },
    originalSitting: { type: Number, min: 0 },
    originalStanding: { type: Number, min: 0 },
    correctionReason: { type: String },
    correctedByUid: { type: String },
    correctedByRole: { type: String, enum: USER_ROLES },
    voidedByUid: { type: String },
    idempotencyKey: { type: String, trim: true },
  },
  {
    collection: 'passengerCounts',
    timestamps: true,
    versionKey: false,
  }
);

passengerCountSchema.index({ entryId: 1 }, { unique: true });
passengerCountSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
passengerCountSchema.index({ checkpointId: 1, recordedAt: -1 });
passengerCountSchema.index({ routeId: 1, direction: 1, recordedAt: -1 });
passengerCountSchema.index({ busId: 1, recordedAt: -1 });
passengerCountSchema.index({ ownerId: 1, recordedAt: -1 });
passengerCountSchema.index({ checkerId: 1, recordedAt: -1 });
passengerCountSchema.index(
  { anomaly: 1, recordedAt: -1 },
  { partialFilterExpression: { anomaly: true } }
);
// 365-day TTL retention on raw counts (long-term history is preserved in demandAggregates)
passengerCountSchema.index({ recordedAt: 1 }, { expireAfterSeconds: 31536000 });

export const PassengerCountModel: Model<IPassengerCount> =
  mongoose.models.PassengerCount ||
  mongoose.model<IPassengerCount>('PassengerCount', passengerCountSchema);

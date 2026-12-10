import mongoose, { Schema, type Model } from 'mongoose';
import { CROWD_STATUSES, type CrowdStatus } from '../config/constants';

export interface IGeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
}

export interface ICheckpoint {
  checkpointId: string;
  routeId: string;
  name: string;
  nameBn: string;
  order: number;
  location: IGeoPoint;
  radiusMeters: number;
  avgTravelMinFromPrev: number;
  currentSitting?: number;
  currentStanding?: number;
  crowdLevel?: CrowdStatus;
  lastUpdatedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const geoPointSchema = new Schema<IGeoPoint>(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (coords: number[]) =>
          Array.isArray(coords) &&
          coords.length === 2 &&
          coords[0] >= -180 &&
          coords[0] <= 180 &&
          coords[1] >= -90 &&
          coords[1] <= 90,
        message: 'location.coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false }
);

const checkpointSchema = new Schema<ICheckpoint>(
  {
    checkpointId: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, required: true, trim: true },
    order: { type: Number, required: true, min: 1 },
    location: { type: geoPointSchema, required: true },
    radiusMeters: { type: Number, required: true, default: 100, min: 10, max: 2000 },
    avgTravelMinFromPrev: { type: Number, required: true, default: 6, min: 1 },
    currentSitting: { type: Number, min: 0 },
    currentStanding: { type: Number, min: 0 },
    crowdLevel: { type: String, enum: CROWD_STATUSES },
    lastUpdatedAt: { type: Date },
  },
  {
    collection: 'checkpoints',
    timestamps: true,
    versionKey: false,
  }
);

checkpointSchema.index({ checkpointId: 1 }, { unique: true });
checkpointSchema.index({ routeId: 1, order: 1 }, { unique: true });
checkpointSchema.index({ location: '2dsphere' });

export const CheckpointModel: Model<ICheckpoint> =
  mongoose.models.Checkpoint || mongoose.model<ICheckpoint>('Checkpoint', checkpointSchema);

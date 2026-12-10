import mongoose, { Schema, type Model } from 'mongoose';
import { CROWD_STATUSES, DIRECTIONS, type CrowdStatus, type Direction } from '../config/constants';

export interface IBusLatestStatus {
  busId: string;
  plate: string;
  company: string;
  companyBn: string;
  ownerId: string;
  routeId: string;
  direction: Direction;
  lastCheckpointId: string;
  lastCheckpointName: string;
  lastCheckpointNameBn: string;
  lastCheckpointOrder: number;
  lastEntryId: string;
  recordedAt: Date;
  sitting: number;
  standing: number;
  total: number;
  sittingCapacity: number;
  standingCapacity: number;
  crowdLevel: CrowdStatus;
  anomaly: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const busLatestStatusSchema = new Schema<IBusLatestStatus>(
  {
    busId: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    companyBn: { type: String, required: true, trim: true },
    ownerId: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true },
    direction: { type: String, enum: DIRECTIONS, required: true },
    lastCheckpointId: { type: String, required: true, trim: true },
    lastCheckpointName: { type: String, required: true, trim: true },
    lastCheckpointNameBn: { type: String, required: true, trim: true },
    lastCheckpointOrder: { type: Number, required: true, min: 1 },
    lastEntryId: { type: String, required: true, trim: true },
    recordedAt: { type: Date, required: true },
    sitting: { type: Number, required: true, min: 0 },
    standing: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    sittingCapacity: { type: Number, required: true, min: 1 },
    standingCapacity: { type: Number, required: true, min: 0 },
    crowdLevel: { type: String, enum: CROWD_STATUSES, required: true },
    anomaly: { type: Boolean, default: false },
  },
  {
    collection: 'busLatestStatus',
    timestamps: true,
    versionKey: false,
  }
);

busLatestStatusSchema.index({ busId: 1 }, { unique: true });
busLatestStatusSchema.index({ routeId: 1, direction: 1, lastCheckpointOrder: 1, recordedAt: -1 });
busLatestStatusSchema.index({ ownerId: 1, recordedAt: -1 });

export const BusLatestStatusModel: Model<IBusLatestStatus> =
  mongoose.models.BusLatestStatus ||
  mongoose.model<IBusLatestStatus>('BusLatestStatus', busLatestStatusSchema);

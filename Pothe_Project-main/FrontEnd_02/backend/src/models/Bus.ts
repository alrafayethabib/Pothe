import mongoose, { Schema, type Model } from 'mongoose';
import { BUS_STATUSES, type BusStatus } from '../config/constants';

export interface IBusCapacity {
  sitting: number;
  standing: number;
  total: number;
}

export interface IBus {
  code: string;
  plate: string;
  company: string;
  companyBn: string;
  routeId: string;
  ownerId: string;
  capacity: IBusCapacity;
  driverName?: string;
  status: BusStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

const busCapacitySchema = new Schema<IBusCapacity>(
  {
    sitting: { type: Number, required: true, min: 1 },
    standing: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const busSchema = new Schema<IBus>(
  {
    code: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    companyBn: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true },
    ownerId: { type: String, required: true, trim: true },
    capacity: { type: busCapacitySchema, required: true },
    driverName: { type: String, trim: true },
    status: { type: String, enum: BUS_STATUSES, default: 'active' },
  },
  {
    collection: 'buses',
    timestamps: true,
    versionKey: false,
  }
);

busSchema.index({ code: 1 }, { unique: true });
busSchema.index({ plate: 1 }, { unique: true });
busSchema.index({ routeId: 1, status: 1 });
busSchema.index({ ownerId: 1, status: 1 });
busSchema.index({ company: 1 });

export const BusModel: Model<IBus> = mongoose.models.Bus || mongoose.model<IBus>('Bus', busSchema);

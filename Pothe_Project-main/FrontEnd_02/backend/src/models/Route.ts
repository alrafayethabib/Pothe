import mongoose, { Schema, type Model } from 'mongoose';
import { TRAFFIC_LEVELS, type TrafficLevel } from '../config/constants';

export interface IRoute {
  code: string;
  name: string;
  nameBn: string;
  origin: string;
  originBn: string;
  destination: string;
  destinationBn: string;
  via: string;
  viaBn: string;
  distanceKm: number;
  durationMin: number;
  trafficLevel: TrafficLevel;
  isRecommended: boolean;
  isActive: boolean;
  checkpointIds: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

const routeSchema = new Schema<IRoute>(
  {
    code: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, required: true, trim: true },
    origin: { type: String, required: true, trim: true },
    originBn: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    destinationBn: { type: String, required: true, trim: true },
    via: { type: String, required: true, trim: true },
    viaBn: { type: String, required: true, trim: true },
    distanceKm: { type: Number, required: true, min: 0 },
    durationMin: { type: Number, required: true, min: 1 },
    trafficLevel: { type: String, enum: TRAFFIC_LEVELS, default: 'moderate' },
    isRecommended: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    checkpointIds: { type: [String], default: [] },
  },
  {
    collection: 'routes',
    timestamps: true,
    versionKey: false,
  }
);

routeSchema.index({ code: 1 }, { unique: true });
routeSchema.index({ isActive: 1, isRecommended: -1, durationMin: 1 });

export const RouteModel: Model<IRoute> =
  mongoose.models.Route || mongoose.model<IRoute>('Route', routeSchema);

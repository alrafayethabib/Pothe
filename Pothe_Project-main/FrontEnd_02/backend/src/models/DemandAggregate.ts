import mongoose, { Schema, type Model } from 'mongoose';

export const AGGREGATE_GRANULARITIES = [
  'daily',
  'weekly',
  'monthly',
  'six_monthly',
  'yearly',
] as const;
export type AggregateGranularity = (typeof AGGREGATE_GRANULARITIES)[number];

export interface IHourlyHistogramPoint {
  hour: string;
  avgSitting: number;
  avgStanding: number;
  totalPassengers: number;
  avgOccupancyPercent: number;
}

export interface IDemandAggregate {
  granularity: AggregateGranularity;
  periodKey: string;
  routeId: string;
  checkpointId: string;
  checkpointName?: string;
  totalSitting: number;
  totalStanding: number;
  totalPassengers: number;
  countSamples: number;
  tripCount: number;
  anomalyCount: number;
  avgOccupancyPercent: number;
  peakHour: string;
  complaintCount: number;
  hourlyHistogram: IHourlyHistogramPoint[];
  computedAt: Date;
}

const hourlyHistogramSchema = new Schema<IHourlyHistogramPoint>(
  {
    hour: { type: String, required: true },
    avgSitting: { type: Number, required: true, min: 0 },
    avgStanding: { type: Number, required: true, min: 0 },
    totalPassengers: { type: Number, required: true, min: 0 },
    avgOccupancyPercent: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const demandAggregateSchema = new Schema<IDemandAggregate>(
  {
    granularity: { type: String, enum: AGGREGATE_GRANULARITIES, required: true },
    periodKey: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true, default: 'all' },
    checkpointId: { type: String, required: true, trim: true, default: 'all' },
    checkpointName: { type: String, trim: true },
    totalSitting: { type: Number, required: true, min: 0, default: 0 },
    totalStanding: { type: Number, required: true, min: 0, default: 0 },
    totalPassengers: { type: Number, required: true, min: 0, default: 0 },
    countSamples: { type: Number, required: true, min: 0, default: 0 },
    tripCount: { type: Number, required: true, min: 0, default: 0 },
    anomalyCount: { type: Number, required: true, min: 0, default: 0 },
    avgOccupancyPercent: { type: Number, required: true, min: 0, default: 0 },
    peakHour: { type: String, default: '08:00' },
    complaintCount: { type: Number, required: true, min: 0, default: 0 },
    hourlyHistogram: { type: [hourlyHistogramSchema], default: [] },
    computedAt: { type: Date, required: true, default: Date.now },
  },
  {
    collection: 'demandAggregates',
    versionKey: false,
  }
);

demandAggregateSchema.index(
  { granularity: 1, routeId: 1, checkpointId: 1, periodKey: -1 },
  { unique: true }
);

export const DemandAggregateModel: Model<IDemandAggregate> =
  mongoose.models.DemandAggregate ||
  mongoose.model<IDemandAggregate>('DemandAggregate', demandAggregateSchema);

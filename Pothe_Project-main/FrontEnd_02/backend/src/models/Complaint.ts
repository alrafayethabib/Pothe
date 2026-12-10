import mongoose, { Schema, type Model } from 'mongoose';
import {
  COMPLAINT_AGAINST,
  COMPLAINT_STATUSES,
  type ComplaintAgainst,
  type ComplaintStatus,
} from '../config/constants';

export interface IComplaintTimelineStep {
  title: string;
  time: string;
  isCompleted: boolean;
}

export interface IComplaint {
  complaintId: string;
  reporterId: string;
  targetType: ComplaintAgainst;
  targetId?: string;
  targetName: string;
  busId?: string;
  plate?: string;
  ownerId?: string;
  company?: string;
  routeId?: string;
  checkpointId?: string;
  checkpointName?: string;
  category: string;
  categoryBn: string;
  message: string;
  photoUrl?: string;
  status: ComplaintStatus;
  timeline: IComplaintTimelineStep[];
  resolutionNote?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const timelineStepSchema = new Schema<IComplaintTimelineStep>(
  {
    title: { type: String, required: true },
    time: { type: String, required: true },
    isCompleted: { type: Boolean, required: true },
  },
  { _id: false }
);

const complaintSchema = new Schema<IComplaint>(
  {
    complaintId: { type: String, required: true, trim: true },
    reporterId: { type: String, required: true, trim: true },
    targetType: { type: String, enum: COMPLAINT_AGAINST, required: true },
    targetId: { type: String, trim: true },
    targetName: { type: String, required: true, trim: true },
    busId: { type: String, trim: true },
    plate: { type: String, trim: true },
    ownerId: { type: String, trim: true },
    company: { type: String, trim: true },
    routeId: { type: String, trim: true },
    checkpointId: { type: String, trim: true },
    checkpointName: { type: String, trim: true },
    category: { type: String, required: true, trim: true },
    categoryBn: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    photoUrl: { type: String, maxlength: 2048 },
    status: { type: String, enum: COMPLAINT_STATUSES, default: 'open' },
    timeline: { type: [timelineStepSchema], default: [] },
    resolutionNote: { type: String, trim: true },
  },
  {
    collection: 'complaints',
    timestamps: true,
    versionKey: false,
  }
);

complaintSchema.index({ complaintId: 1 }, { unique: true });
complaintSchema.index({ status: 1, createdAt: -1 });
complaintSchema.index({ ownerId: 1, status: 1, createdAt: -1 });
complaintSchema.index({ reporterId: 1, createdAt: -1 });
complaintSchema.index({ routeId: 1, category: 1 });

export const ComplaintModel: Model<IComplaint> =
  mongoose.models.Complaint || mongoose.model<IComplaint>('Complaint', complaintSchema);

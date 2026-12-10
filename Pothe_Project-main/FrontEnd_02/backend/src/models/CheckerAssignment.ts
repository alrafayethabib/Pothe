import mongoose, { Schema, type Model } from 'mongoose';

export interface ICheckerAssignment {
  assignmentId: string;
  checkerId: string;
  checkerName: string;
  routeId: string;
  checkpointId: string;
  checkpointName: string;
  checkpointNameBn: string;
  direction: 'up' | 'down' | 'both';
  shift: string;
  active: boolean;
  validFrom: Date;
  validTo?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const checkerAssignmentSchema = new Schema<ICheckerAssignment>(
  {
    assignmentId: { type: String, required: true, trim: true },
    checkerId: { type: String, required: true, trim: true },
    checkerName: { type: String, required: true, trim: true },
    routeId: { type: String, required: true, trim: true },
    checkpointId: { type: String, required: true, trim: true },
    checkpointName: { type: String, required: true, trim: true },
    checkpointNameBn: { type: String, required: true, trim: true },
    direction: { type: String, enum: ['up', 'down', 'both'], default: 'both' },
    shift: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
    validFrom: { type: Date, required: true, default: Date.now },
    validTo: { type: Date },
  },
  {
    collection: 'checkerAssignments',
    timestamps: true,
    versionKey: false,
  }
);

checkerAssignmentSchema.index({ assignmentId: 1 }, { unique: true });
checkerAssignmentSchema.index({ checkerId: 1, active: 1, validFrom: -1 });
checkerAssignmentSchema.index({ routeId: 1, checkpointId: 1, active: 1 });

export const CheckerAssignmentModel: Model<ICheckerAssignment> =
  mongoose.models.CheckerAssignment ||
  mongoose.model<ICheckerAssignment>('CheckerAssignment', checkerAssignmentSchema);

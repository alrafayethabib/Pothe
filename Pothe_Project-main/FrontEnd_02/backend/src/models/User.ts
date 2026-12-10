import mongoose, { Schema, type Model } from 'mongoose';
import { LANGUAGES, USER_ROLES, type Language, type UserRole } from '../config/constants';

export interface IUser {
  firebaseUid: string;
  loginId?: string;
  email?: string;
  role: UserRole;
  name: string;
  phone?: string;
  company?: string;
  language: Language;
  isVerified: boolean;
  status: 'active' | 'warned' | 'suspended';
  warningCount: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    firebaseUid: { type: String, required: true, trim: true },
    loginId: { type: String, trim: true, lowercase: true },
    email: { type: String, trim: true, lowercase: true },
    role: { type: String, enum: USER_ROLES, required: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    company: { type: String, trim: true },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    isVerified: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'warned', 'suspended'], default: 'active' },
    warningCount: { type: Number, default: 0, min: 0 },
  },
  {
    collection: 'users',
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index({ firebaseUid: 1 }, { unique: true });
userSchema.index({ loginId: 1 }, { unique: true, sparse: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ company: 1 }, { sparse: true });

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);

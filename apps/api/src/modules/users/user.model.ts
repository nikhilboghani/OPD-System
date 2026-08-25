import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

import { userRoles } from '@/modules/users/user-role';

const refreshSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: userRoles, required: true, index: true },
    mobile: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    isActive: { type: Boolean, default: true, index: true },
    lastLoginAt: { type: Date },
    passwordResetVersion: { type: Number, default: 0 },
    sessionVersion: { type: Number, default: 0 },
    refreshSessions: { type: [refreshSessionSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export type RefreshSession = {
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
};

export type User = {
  clinicId?: unknown;
  firstName: string;
  lastName: string;
  username: string;
  passwordHash: string;
  role: string;
  mobile?: string;
  email?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  passwordResetVersion: number;
  sessionVersion: number;
  refreshSessions: RefreshSession[];
  createdBy?: unknown;
};
export type UserDocument = HydratedDocument<User>;

export const UserModel =
  ((models.User as Model<UserDocument> | undefined) || model<UserDocument>('User', userSchema));

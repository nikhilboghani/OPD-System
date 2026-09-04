import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

export const patientGenders = ['MALE', 'FEMALE', 'OTHER'] as const;
export type PatientGender = (typeof patientGenders)[number];

const patientSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    patientNumber: { type: String, required: true, trim: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, trim: true },
    mobile: { type: String, required: true, trim: true, index: true },
    alternateMobile: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    gender: { type: String, enum: patientGenders, required: true },
    dateOfBirth: { type: Date },
    age: { type: Number },
    bloodGroup: { type: String, trim: true },
    occupation: { type: String, trim: true },
    locality: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },
    address: { type: String, trim: true },
    referredBy: { type: String, trim: true },
    emergencyContactName: { type: String, trim: true },
    emergencyContactPhone: { type: String, trim: true },
    profilePhoto: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

patientSchema.index({ clinicId: 1, patientNumber: 1 }, { unique: true });
patientSchema.index({ clinicId: 1, mobile: 1 });

export type Patient = {
  clinicId: unknown;
  patientNumber: string;
  firstName: string;
  lastName?: string;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  gender: PatientGender;
  dateOfBirth?: Date;
  age?: number;
  bloodGroup?: string;
  occupation?: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  referredBy?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  profilePhoto?: string;
  isActive: boolean;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type PatientDocument = HydratedDocument<Patient>;

export const PatientModel =
  ((models.Patient as Model<PatientDocument> | undefined) || model<PatientDocument>('Patient', patientSchema));

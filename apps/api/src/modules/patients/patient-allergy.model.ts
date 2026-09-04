import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

const patientAllergySchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    allergyMasterId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    customName: { type: String, trim: true },
    type: { type: String, enum: ['DRUG', 'FOOD', 'OTHER'], required: true },
    notes: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export type PatientAllergy = {
  clinicId: unknown;
  patientId: unknown;
  allergyMasterId?: unknown;
  customName?: string;
  type: 'DRUG' | 'FOOD' | 'OTHER';
  notes?: string;
  isActive: boolean;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type PatientAllergyDocument = HydratedDocument<PatientAllergy>;

export const PatientAllergyModel =
  ((models.PatientAllergy as Model<PatientAllergyDocument> | undefined) ||
    model<PatientAllergyDocument>('PatientAllergy', patientAllergySchema));

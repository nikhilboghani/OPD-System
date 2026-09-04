import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

export const clinicalSettingTypes = [
  'COMPLAINT',
  'DIAGNOSIS',
  'ALLERGY',
  'MEDICINE',
  'ADVICE',
  'TREATMENT',
  'EXAMINATION_INSPECTION',
  'EXAMINATION_DRE',
  'EXAMINATION_PROCTOSCOPY',
  'EXAMINATION_LOCATION',
  'FREQUENCY',
  'PRESET',
] as const;

export type ClinicalSettingType = (typeof clinicalSettingTypes)[number];

const presetMedicineSchema = new Schema(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    dosage: { type: String, trim: true },
    frequencyId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    duration: { type: String, trim: true },
    instruction: { type: String, trim: true },
  },
  { _id: false },
);

const clinicalSettingSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    type: { type: String, enum: clinicalSettingTypes, required: true, index: true },
    name: { type: String, trim: true },
    description: { type: String, trim: true },
    displayOrder: { type: Number },
    allergyType: { type: String, enum: ['DRUG', 'FOOD', 'OTHER'] },
    medicineName: { type: String, trim: true },
    genericName: { type: String, trim: true },
    strength: { type: String, trim: true },
    form: {
      type: String,
      enum: ['TABLET', 'CAPSULE', 'SYRUP', 'CREAM', 'OINTMENT', 'POWDER', 'INJECTION', 'OTHER'],
    },
    defaultDosage: { type: String, trim: true },
    defaultFrequencyId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    defaultDuration: { type: String, trim: true },
    defaultInstruction: { type: String, trim: true },
    advice: { type: String, trim: true },
    category: { type: String, trim: true },
    defaultCharge: { type: Number },
    code: { type: String, trim: true },
    complaintIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    diagnosisIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    medicines: [presetMedicineSchema],
    adviceIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    treatmentIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    followUpDays: { type: Number },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

clinicalSettingSchema.index({ clinicId: 1, type: 1, name: 1 });
clinicalSettingSchema.index({ clinicId: 1, type: 1, medicineName: 1 });
clinicalSettingSchema.index({ clinicId: 1, type: 1, code: 1 });

export type ClinicalSetting = {
  clinicId: unknown;
  type: ClinicalSettingType;
  name?: string;
  description?: string;
  displayOrder?: number;
  allergyType?: 'DRUG' | 'FOOD' | 'OTHER';
  medicineName?: string;
  genericName?: string;
  strength?: string;
  form?: 'TABLET' | 'CAPSULE' | 'SYRUP' | 'CREAM' | 'OINTMENT' | 'POWDER' | 'INJECTION' | 'OTHER';
  defaultDosage?: string;
  defaultFrequencyId?: unknown;
  defaultDuration?: string;
  defaultInstruction?: string;
  advice?: string;
  category?: string;
  defaultCharge?: number;
  code?: string;
  complaintIds?: unknown[];
  diagnosisIds?: unknown[];
  medicines?: Array<{
    medicineId: unknown;
    dosage?: string;
    frequencyId?: unknown;
    duration?: string;
    instruction?: string;
  }>;
  adviceIds?: unknown[];
  treatmentIds?: unknown[];
  followUpDays?: number;
  isActive: boolean;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type ClinicalSettingDocument = HydratedDocument<ClinicalSetting>;

export const ClinicalSettingModel =
  ((models.ClinicalSetting as Model<ClinicalSettingDocument> | undefined) ||
    model<ClinicalSettingDocument>('ClinicalSetting', clinicalSettingSchema));

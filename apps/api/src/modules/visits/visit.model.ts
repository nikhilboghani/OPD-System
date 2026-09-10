import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

export const visitTypes = ['NEW_CONSULTATION', 'FOLLOW_UP'] as const;
export const visitStatuses = ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;

const selectedItemSchema = new Schema(
  {
    masterId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    customText: { type: String, trim: true },
    duration: { type: String, trim: true },
    notes: { type: String, trim: true },
    isPrimary: { type: Boolean },
  },
  { _id: true },
);

const medicineSchema = new Schema(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    medicineName: { type: String, required: true, trim: true },
    strength: { type: String, trim: true },
    dosage: { type: String, required: true, trim: true },
    frequencyId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    frequencyText: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    instruction: { type: String, trim: true },
  },
  { _id: true },
);

const examinationSchema = new Schema(
  {
    generalNotes: { type: String, trim: true },
    inspectionNotes: { type: String, trim: true },
    inspectionFindingIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    drePerformed: { type: Boolean, default: false },
    dreNotes: { type: String, trim: true },
    dreFindingIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    proctoscopyPerformed: { type: Boolean, default: false },
    proctoscopyNotes: { type: String, trim: true },
    proctoscopyFindingIds: [{ type: Schema.Types.ObjectId, ref: 'ClinicalSetting' }],
    diagnosisLocationId: { type: Schema.Types.ObjectId, ref: 'ClinicalSetting' },
    diagnosisLocationNotes: { type: String, trim: true },
    findings: { type: String, trim: true },
    chartImageUrl: { type: String, trim: true, maxlength: 700000 },
    chartDrawing: { type: String, trim: true, maxlength: 200000 },
    chartSavedAt: { type: Date },
    chartSavedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const followUpSchema = new Schema(
  {
    followUpRequired: { type: Boolean, default: false },
    followUpDate: { type: Date },
    followUpAfterDays: { type: Number },
    followUpNotes: { type: String, trim: true },
  },
  { _id: false },
);

const documentSchema = new Schema(
  {
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    dataUrl: { type: String, required: true, maxlength: 2500000 },
    note: { type: String, trim: true },
    capturedAt: { type: Date, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const visitSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
    visitNumber: { type: String, required: true, trim: true },
    visitType: { type: String, enum: visitTypes, required: true },
    reasonForVisit: { type: String, trim: true },
    historyNotes: { type: String, trim: true },
    examination: { type: examinationSchema, default: () => ({}) },
    complaints: [selectedItemSchema],
    diagnoses: [selectedItemSchema],
    medicines: [medicineSchema],
    treatments: [selectedItemSchema],
    advice: [selectedItemSchema],
    allergyIds: [{ type: Schema.Types.ObjectId, ref: 'PatientAllergy' }],
    documents: [documentSchema],
    followUp: { type: followUpSchema, default: () => ({ followUpRequired: false }) },
    status: { type: String, enum: visitStatuses, default: 'IN_PROGRESS', index: true },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

visitSchema.index({ clinicId: 1, patientId: 1, createdAt: -1 });

export type VisitDocument = HydratedDocument<{
  clinicId: unknown;
  branchId: unknown;
  patientId: unknown;
  doctorId: unknown;
  appointmentId?: unknown;
  visitNumber: string;
  visitType: 'NEW_CONSULTATION' | 'FOLLOW_UP';
  reasonForVisit?: string;
  historyNotes?: string;
  examination?: Record<string, unknown>;
  complaints?: unknown[];
  diagnoses?: unknown[];
  medicines?: unknown[];
  treatments?: unknown[];
  advice?: unknown[];
  allergyIds?: unknown[];
  documents?: unknown[];
  followUp?: Record<string, unknown>;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startedAt: Date;
  completedAt?: Date;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
}>;

export const VisitModel =
  ((models.Visit as Model<VisitDocument> | undefined) || model<VisitDocument>('Visit', visitSchema));

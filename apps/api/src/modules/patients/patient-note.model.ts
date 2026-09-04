import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

const patientNoteSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    note: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export type PatientNote = {
  clinicId: unknown;
  patientId: unknown;
  note: string;
  isActive: boolean;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type PatientNoteDocument = HydratedDocument<PatientNote>;

export const PatientNoteModel =
  ((models.PatientNote as Model<PatientNoteDocument> | undefined) ||
    model<PatientNoteDocument>('PatientNote', patientNoteSchema));

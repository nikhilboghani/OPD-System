import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

export const appointmentStatuses = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;
export type AppointmentStatus = (typeof appointmentStatuses)[number];

const appointmentSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: 'Branch', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointmentDate: { type: Date, required: true, index: true },
    appointmentTime: { type: String, required: true, trim: true },
    reason: { type: String, trim: true },
    notes: { type: String, trim: true },
    status: { type: String, enum: appointmentStatuses, default: 'SCHEDULED', index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

appointmentSchema.index({ clinicId: 1, appointmentDate: 1, branchId: 1, doctorId: 1 });

export type Appointment = {
  clinicId: unknown;
  branchId: unknown;
  patientId: unknown;
  doctorId: unknown;
  appointmentDate: Date;
  appointmentTime: string;
  reason?: string;
  notes?: string;
  status: AppointmentStatus;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type AppointmentDocument = HydratedDocument<Appointment>;

export const AppointmentModel =
  ((models.Appointment as Model<AppointmentDocument> | undefined) ||
    model<AppointmentDocument>('Appointment', appointmentSchema));

import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

const paymentSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER'], required: true },
    note: { type: String, trim: true },
    receivedAt: { type: Date, default: Date.now },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true },
);

const billSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    visitId: { type: Schema.Types.ObjectId, ref: 'Visit', required: true, unique: true },
    invoiceNumber: { type: String, required: true, trim: true },
    items: [{ label: { type: String, required: true, trim: true }, amount: { type: Number, required: true, min: 0 } }],
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    payments: { type: [paymentSchema], default: [] },
    notes: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

billSchema.index({ clinicId: 1, patientId: 1, createdAt: -1 });

export type BillDocument = HydratedDocument<{
  clinicId: unknown; patientId: unknown; visitId: unknown; invoiceNumber: string;
  items: Array<{ label: string; amount: number }>; subtotal: number; discount: number; total: number;
  payments: Array<{ amount: number; method: string; note?: string; receivedAt: Date; receivedBy: unknown }>;
  notes?: string; createdBy: unknown; createdAt: Date; updatedAt: Date;
}>;

export const BillModel = ((models.Bill as Model<BillDocument> | undefined) || model<BillDocument>('Bill', billSchema));

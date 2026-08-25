import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

const clinicSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    registrationNumber: { type: String, trim: true },
    address: { type: String, trim: true },
    logo: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export type Clinic = {
  name: string;
  phone: string;
  email?: string;
  registrationNumber?: string;
  address?: string;
  logo?: string;
  isActive: boolean;
  createdBy: unknown;
};
export type ClinicDocument = HydratedDocument<Clinic>;

export const ClinicModel =
  ((models.Clinic as Model<ClinicDocument> | undefined) ||
    model<ClinicDocument>('Clinic', clinicSchema));

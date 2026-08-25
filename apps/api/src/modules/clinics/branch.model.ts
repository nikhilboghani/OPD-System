import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

const branchSchema = new Schema(
  {
    clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    address: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type Branch = {
  clinicId: unknown;
  name: string;
  phone?: string;
  address: string;
  isActive: boolean;
};
export type BranchDocument = HydratedDocument<Branch>;

export const BranchModel =
  ((models.Branch as Model<BranchDocument> | undefined) ||
    model<BranchDocument>('Branch', branchSchema));

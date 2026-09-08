import { Schema, model, type HydratedDocument } from 'mongoose';

type IdempotencyRecord = {
  ownerKey: string;
  key: string;
  method: string;
  path: string;
  statusCode: number;
  responseBody: unknown;
  createdAt: Date;
  updatedAt: Date;
};

export type IdempotencyDocument = HydratedDocument<IdempotencyRecord>;

const idempotencySchema = new Schema<IdempotencyRecord>(
  {
    ownerKey: { type: String, required: true, index: true },
    key: { type: String, required: true },
    method: { type: String, required: true },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true },
);

idempotencySchema.index({ ownerKey: 1, key: 1, method: 1, path: 1 }, { unique: true });
idempotencySchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const IdempotencyModel = model<IdempotencyRecord>('IdempotencyRecord', idempotencySchema);

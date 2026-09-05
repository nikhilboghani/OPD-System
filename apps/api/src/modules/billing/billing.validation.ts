import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const payment = z.object({ amount: z.coerce.number().positive(), method: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER']), note: z.string().trim().optional() });
const items = z.array(z.object({ label: z.string().trim().min(1), amount: z.coerce.number().min(0) })).min(1);
export const billIdParamsSchema = z.object({ params: z.object({ billId: objectId }) });
export const patientBillParamsSchema = z.object({ params: z.object({ patientId: objectId }) });
export const createBillSchema = z.object({ body: z.object({ patientId: objectId, visitId: objectId, items, discount: z.coerce.number().min(0).default(0), payments: z.array(payment).default([]), notes: z.string().trim().optional() }) });
export const addPaymentSchema = z.object({ body: payment });

import type { RequestHandler } from 'express';
import { BillModel, type BillDocument } from '@/modules/billing/billing.model';
import { assertPatientAccess, getActorClinicId, toObjectId } from '@/modules/patients/patient.service';
import { VisitModel } from '@/modules/visits/visit.model';
import { AppError } from '@/shared/errors/AppError';
import { sendSuccess } from '@/shared/utils/api-response';

const serialize = (bill: BillDocument) => {
  const paid = bill.payments.reduce((sum, payment) => sum + payment.amount, 0);
  return { id: bill._id.toString(), clinicId: String(bill.clinicId), patientId: String(bill.patientId), visitId: String(bill.visitId), invoiceNumber: bill.invoiceNumber, items: bill.items, subtotal: bill.subtotal, discount: bill.discount, total: bill.total, paid, due: Math.max(bill.total - paid, 0), credit: Math.max(paid - bill.total, 0), payments: bill.payments, notes: bill.notes, createdAt: bill.createdAt, updatedAt: bill.updatedAt };
};
const nextInvoice = async (clinicId: string) => `INV-${String((await BillModel.countDocuments({ clinicId })) + 1).padStart(6, '0')}`;

export const listPatientBills: RequestHandler = async (req, res, next) => {
  try { const clinicId = getActorClinicId(req.authUser!); await assertPatientAccess(String(req.params.patientId), clinicId); const bills = await BillModel.find({ clinicId, patientId: req.params.patientId }).sort({ createdAt: -1 }); const serialized = bills.map(serialize); const total = serialized.reduce((sum, bill) => sum + bill.total, 0); const paid = serialized.reduce((sum, bill) => sum + bill.paid, 0); sendSuccess(res, 200, 'Patient billing loaded', { bills: serialized, summary: { total, paid, due: Math.max(total - paid, 0), credit: Math.max(paid - total, 0) } }); } catch (error) { next(error); }
};

export const createBill: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!); const patient = await assertPatientAccess(req.body.patientId, clinicId); const visit = await VisitModel.findOne({ _id: req.body.visitId, clinicId, patientId: patient._id });
    if (!visit || visit.status !== 'COMPLETED') throw new AppError('Only a completed visit can be billed', 400, 'VISIT_NOT_COMPLETED');
    if (await BillModel.exists({ clinicId, visitId: visit._id })) throw new AppError('This visit already has an invoice', 409, 'BILL_EXISTS');
    const subtotal = req.body.items.reduce((sum: number, item: { amount: number }) => sum + item.amount, 0); const discount = Math.min(req.body.discount ?? 0, subtotal); const total = subtotal - discount;
    const bill = await BillModel.create({ ...req.body, clinicId: toObjectId(clinicId), patientId: patient._id, visitId: visit._id, invoiceNumber: await nextInvoice(clinicId), subtotal, discount, total, payments: req.body.payments.map((payment: object) => ({ ...payment, receivedBy: toObjectId(req.authUser!.id) })), createdBy: toObjectId(req.authUser!.id) });
    sendSuccess(res, 201, 'Invoice created', { bill: serialize(bill) });
  } catch (error) { next(error); }
};

export const addPayment: RequestHandler = async (req, res, next) => {
  try { const clinicId = getActorClinicId(req.authUser!); const bill = await BillModel.findOne({ _id: req.params.billId, clinicId }); if (!bill) throw new AppError('Invoice not found', 404, 'BILL_NOT_FOUND'); const paid = bill.payments.reduce((sum, payment) => sum + payment.amount, 0); if (req.body.amount > bill.total - paid) throw new AppError('Payment exceeds the remaining due amount', 400, 'PAYMENT_EXCEEDS_DUE'); bill.payments.push({ ...req.body, receivedBy: toObjectId(req.authUser!.id), receivedAt: new Date() } as never); await bill.save(); sendSuccess(res, 200, 'Payment recorded', { bill: serialize(bill) }); } catch (error) { next(error); }
};

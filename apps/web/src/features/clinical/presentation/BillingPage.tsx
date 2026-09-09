import { useCallback, useEffect, useState } from 'react';
import { FaArrowLeft, FaCreditCard, FaFileInvoiceDollar, FaPlus, FaPrint } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';

import { PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import {
  billingApi,
  patientsApi,
  visitsApi,
  type Bill,
  type BillingSummary,
  type Patient,
  type Visit,
} from '../infrastructure/clinical.api';

const money = (value: number) => `Rs. ${value.toFixed(2)}`;
const summarizeBills = (bills: Bill[]): BillingSummary =>
  bills.reduce(
    (totals, bill) => ({
      total: totals.total + bill.total,
      paid: totals.paid + bill.paid,
      due: totals.due + bill.due,
      credit: totals.credit + bill.credit,
    }),
    { total: 0, paid: 0, due: 0, credit: 0 },
  );

export const BillingPage = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);
  const [patient, setPatient] = useState<Patient>();
  const [bills, setBills] = useState<Bill[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [summary, setSummary] = useState<BillingSummary>({ total: 0, paid: 0, due: 0, credit: 0 });
  const [loading, setLoading] = useState(true);
  const [paymentBill, setPaymentBill] = useState<Bill>();
  const [invoiceVisit, setInvoiceVisit] = useState<Visit>();
  const [charge, setCharge] = useState('');
  const [payment, setPayment] = useState({ amount: '', method: 'CASH', note: '' });

  const load = useCallback(async () => {
    if (!patientId) return;

    try {
      const [profile, billing, visitResponse] = await Promise.all([
        patientsApi.get(patientId),
        billingApi.listByPatient(patientId),
        visitsApi.listByPatient(patientId),
      ]);
      setPatient(profile.data.patient);
      setBills(billing.data.bills);
      setSummary(billing.data.summary);
      setVisits(visitResponse.data.visits);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load billing.'));
    } finally {
      setLoading(false);
    }
  }, [patientId, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const recordPayment = async () => {
    if (!paymentBill || !payment.amount) return;

    try {
      const response = await billingApi.addPayment(paymentBill.id, {
        amount: Number(payment.amount),
        method: payment.method,
        note: payment.note || undefined,
      });
      setBills((current) => {
        const next = current.map((bill) =>
          bill.id === paymentBill.id ? response.data.bill : bill,
        );
        setSummary(summarizeBills(next));
        return next;
      });
      showSuccess('Payment recorded');
      setPaymentBill(undefined);
      setPayment({ amount: '', method: 'CASH', note: '' });
      void load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to record payment.'));
    }
  };

  const createInvoice = async () => {
    if (!invoiceVisit || !patientId || !charge) return;

    try {
      const response = await billingApi.create({
        patientId,
        visitId: invoiceVisit.id,
        items: [{ label: 'Consultation', amount: Number(charge) }],
        discount: 0,
        payments: [],
      });
      setBills((current) => {
        const next = [response.data.bill, ...current];
        setSummary(summarizeBills(next));
        return next;
      });
      showSuccess('Invoice created');
      setInvoiceVisit(undefined);
      setCharge('');
      void load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to create invoice.'));
    }
  };

  if (loading) return <PageLoader label="Loading billing" />;

  const patientTitle = patient
    ? `${patient.firstName} ${patient.lastName ?? ''}`.trim()
    : 'Patient';
  const unbilledVisits = visits.filter(
    (visit) => visit.status === 'COMPLETED' && !bills.some((bill) => bill.visitId === visit.id),
  );

  return (
    <PullToRefresh className="min-w-0 space-y-3" onRefresh={load}>
      <div className="flex items-center justify-between gap-2">
        <button
          aria-label="Back to patient"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-700"
          onClick={() => navigate(`/app/patients/${patientId}`)}
          title="Back"
          type="button"
        >
          <FaArrowLeft aria-hidden="true" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900">
          Billing - {patientTitle}
        </h1>
        <button
          aria-label="Print billing"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-teal-700 text-white"
          onClick={() => window.print()}
          title="Print"
          type="button"
        >
          <FaPrint aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ['Total', summary.total, 'border-slate-200 bg-white text-slate-900'],
          ['Paid', summary.paid, 'border-slate-200 bg-white text-emerald-700'],
          ['Due', summary.due, 'border-rose-200 bg-rose-50 text-rose-700'],
          ['Credit', summary.credit, 'border-amber-200 bg-amber-50 text-amber-700'],
        ].map(([label, value, className]) => (
          <div className={`rounded-lg border p-3 ${className}`} key={label}>
            <p className="text-xs">{label}</p>
            <p className="mt-1 text-base font-semibold">{money(Number(value))}</p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <FaFileInvoiceDollar className="shrink-0 text-teal-700" aria-hidden="true" />
            <h2 className="truncate text-sm font-semibold">Invoices</h2>
          </div>
          {unbilledVisits.length ? (
            <button
              aria-label="Create invoice"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-teal-700 text-white"
              onClick={() => setInvoiceVisit(unbilledVisits[0])}
              title="Create invoice"
              type="button"
            >
              <FaPlus aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {bills.length ? (
          <div className="divide-y divide-slate-100">
            {bills.map((bill) => (
              <div className="flex items-center justify-between gap-3 px-3 py-3" key={bill.id}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {bill.invoiceNumber}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {new Date(bill.createdAt).toLocaleString()} |{' '}
                    {bill.items.map((item) => item.label).join(', ')}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right text-sm">
                    <p className="font-semibold">{money(bill.total)}</p>
                    <p className={bill.due ? 'text-rose-700' : 'text-emerald-700'}>
                      {bill.due ? money(bill.due) : 'Paid'}
                    </p>
                  </div>
                  {bill.due ? (
                    <button
                      aria-label="Record payment"
                      className="grid h-9 w-9 place-items-center rounded-md border border-teal-700 text-teal-700"
                      onClick={() => setPaymentBill(bill)}
                      title="Record payment"
                      type="button"
                    >
                      <FaCreditCard aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-4 py-8 text-center text-sm text-slate-500">No invoices.</div>
        )}
      </div>

      {invoiceVisit ? (
        <Modal title="Create Invoice" onClose={() => setInvoiceVisit(undefined)}>
          <p className="text-xs text-slate-500">{invoiceVisit.visitNumber}</p>
          <input
            autoFocus
            className="mt-3 h-10 w-full rounded-md border border-slate-300 px-3"
            min="0"
            placeholder="Consultation charge"
            type="number"
            value={charge}
            onChange={(event) => setCharge(event.target.value)}
          />
          <div className="mt-4 flex justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              onClick={() => setInvoiceVisit(undefined)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => void createInvoice()}
              type="button"
            >
              Create
            </button>
          </div>
        </Modal>
      ) : null}

      {paymentBill ? (
        <Modal
          title={`Payment - ${paymentBill.invoiceNumber}`}
          onClose={() => setPaymentBill(undefined)}
        >
          <p className="text-xs text-slate-500">Due: {money(paymentBill.due)}</p>
          <div className="mt-3 space-y-3">
            <input
              autoFocus
              className="h-10 w-full rounded-md border border-slate-300 px-3"
              max={paymentBill.due}
              min="0.01"
              placeholder="Amount"
              type="number"
              value={payment.amount}
              onChange={(event) => setPayment({ ...payment, amount: event.target.value })}
            />
            <select
              className="h-10 w-full rounded-md border border-slate-300 px-3"
              value={payment.method}
              onChange={(event) => setPayment({ ...payment, method: event.target.value })}
            >
              <option>CASH</option>
              <option>CARD</option>
              <option>UPI</option>
              <option>BANK_TRANSFER</option>
              <option>OTHER</option>
            </select>
            <input
              className="h-10 w-full rounded-md border border-slate-300 px-3"
              placeholder="Note"
              value={payment.note}
              onChange={(event) => setPayment({ ...payment, note: event.target.value })}
            />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              onClick={() => setPaymentBill(undefined)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
              onClick={() => void recordPayment()}
              type="button"
            >
              Save
            </button>
          </div>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

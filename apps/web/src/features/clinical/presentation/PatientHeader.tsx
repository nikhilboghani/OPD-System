import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { FiAlertTriangle, FiPhone, FiArrowUpRight, FiUser } from 'react-icons/fi';
import type { BillingSummary, Patient } from '../infrastructure/clinical.api';

type PatientHeaderProps = {
  patient: Patient;
  allergyText: string;
  billing: Pick<BillingSummary, 'due' | 'credit'>;
  children: ReactNode;
  navigation?: ReactNode;
};

export const PatientHeader = ({
  patient,
  allergyText,
  billing,
  children,
  navigation,
}: PatientHeaderProps) => (
  <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="bg-linear-to-br from-brand-950 via-brand-900 to-brand-700 text-white">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-3.5 sm:px-6 sm:py-5">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3 sm:gap-4">
          <div className="grid size-13 shrink-0 place-items-center overflow-hidden rounded-full bg-linear-to-br from-brand-300/30 to-brand-500/10 text-brand-100 ring-1 ring-brand-200/40 sm:size-16">
            {patient.profilePhoto ? (
              <img alt="" className="size-full object-cover" src={patient.profilePhoto} />
            ) : (
              <FiUser aria-hidden="true" className="size-7 sm:size-8" strokeWidth={1.65} />
            )}
          </div>
          <div className="min-w-0 wrap-anywhere">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
              <span className="text-brand-200">
                Patient ID{' '}
                <span className="ml-1 tracking-wide select-all">{patient.patientNumber}</span>
              </span>
              {!patient.isActive && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-950">Inactive</span>
              )}
            </div>
            <h2 className="my-1 text-xl leading-tight font-bold sm:text-2xl">
              {patient.firstName} {patient.lastName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] sm:text-sm">
              <span className="capitalize">
                {patient.age != null && <span className="normal-case">{patient.age} years · </span>}
                {patient.gender.toLowerCase()}
              </span>
              <a
                className="inline-flex items-center gap-1.5 hover:underline"
                href={'tel:' + patient.mobile.replace(/\s/g, '')}
              >
                <FiPhone aria-hidden="true" />
                {patient.mobile}
              </a>
            </div>
          </div>
        </div>
        {navigation ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
            {children}
            <div className="flex flex-wrap items-center justify-between gap-x-4 text-xs tabular-nums sm:text-sm">
              <span>
                Due{' '}
                <strong className={billing.due > 0 ? 'text-amber-200' : ''}>
                  ₹{billing.due.toFixed(2)}
                </strong>
              </span>
              <span>
                Credit <strong>₹{billing.credit.toFixed(2)}</strong>
              </span>
              <Link
                className="inline-flex min-h-8 items-center gap-1 font-semibold md:hidden"
                to={'/app/patients/' + patient.id + '/billing'}
              >
                Billing <FiArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
    {(allergyText || !navigation) && (
      <div
        className={
          'flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-sm sm:px-6 ' +
          (allergyText ? 'bg-rose-50' : '')
        }
      >
        {allergyText && (
          <p className="flex min-w-0 items-center gap-2 font-semibold text-rose-800">
            <FiAlertTriangle className="shrink-0" aria-hidden="true" />
            <span className="wrap-anywhere">Allergies: {allergyText}</span>
          </p>
        )}
        {!navigation && (
          <p className="flex flex-wrap gap-x-4 text-slate-600 tabular-nums">
            <span>
              Due{' '}
              <strong className={billing.due > 0 ? 'text-rose-700' : ''}>
                ₹{billing.due.toFixed(2)}
              </strong>
            </span>
            <span>
              Credit <strong>₹{billing.credit.toFixed(2)}</strong>
            </span>
          </p>
        )}
      </div>
    )}
    {navigation}
  </header>
);

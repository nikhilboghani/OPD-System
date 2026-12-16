import { useState } from 'react';
import { FiChevronDown, FiEdit2, FiPlus, FiShield, FiUser } from 'react-icons/fi';
import type { Patient, PatientAllergy } from '../infrastructure/clinical.api';
import { VisitSummaries, type VisitSummariesProps } from './VisitSummaries';

type Props = VisitSummariesProps & {
  patient: Patient;
  allergies: PatientAllergy[];
  onEdit: () => void;
  onAddAllergy: () => void;
};

const dateLabel = (date?: string) =>
  date &&
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm sm:px-5';
const action =
  'inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline';

export function PatientOverview({ patient, allergies, onEdit, onAddAllergy, ...history }: Props) {
  const [expanded, setExpanded] = useState(false);
  const details = [
    ['Date of birth', dateLabel(patient.dateOfBirth)],
    ['Blood group', patient.bloodGroup],
    ['Occupation', patient.occupation],
    ['Referred by', patient.referredBy],
    ['Registered', dateLabel(patient.createdAt)],
    ['Alternate phone', patient.alternateMobile],
    ['Email', patient.email],
    [
      'Address',
      [patient.address, patient.locality, patient.city, patient.state, patient.pincode]
        .filter(Boolean)
        .join(', '),
    ],
  ].filter(([, value]) => value);
  return (
    <div
      id="overview"
      className="mt-3 grid min-w-0 items-start gap-3 md:mt-4 md:grid-cols-[minmax(0,1fr)_minmax(17rem,33%)] md:gap-4"
    >
      <aside className="min-w-0 space-y-3 md:col-start-2 md:row-start-1 md:space-y-4">
        <section id="demographics" className={panel}>
          <div className="flex min-h-14 items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <FiUser aria-hidden="true" className="text-brand-700" />
              <span className="hidden md:inline">Patient details</span>
              <button
                type="button"
                aria-controls="patient-details allergies"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
                className="flex min-h-11 items-center gap-1.5 md:hidden"
              >
                Patient details{' '}
                <FiChevronDown aria-hidden="true" className={expanded ? 'rotate-180' : ''} />
              </button>
            </h2>
            <button className={action} type="button" onClick={onEdit} aria-label="Edit patient">
              <FiEdit2 aria-hidden="true" />
              Edit
            </button>
          </div>
          <div
            id="patient-details"
            className={(expanded ? 'block' : 'hidden') + ' border-t border-slate-100 pb-4 md:block'}
          >
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                <dt className="text-slate-500">Status</dt>
                <dd
                  className={
                    'rounded-full px-2.5 py-1 text-xs font-semibold ' +
                    (patient.isActive
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'bg-amber-50 text-amber-900')
                  }
                >
                  {patient.isActive ? 'Active' : 'Inactive'}
                </dd>
              </div>
              {details.map(([label, value]) => (
                <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-3">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="font-medium wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
            {(patient.emergencyContactName || patient.emergencyContactPhone) && (
              <div className="mt-1 rounded-xl bg-slate-50 p-3 text-sm wrap-anywhere">
                <h3 className="text-xs font-medium text-slate-600">Emergency contact</h3>
                <p className="mt-1 font-semibold">{patient.emergencyContactName}</p>
                {patient.emergencyContactPhone && (
                  <a
                    className="font-medium text-brand-700 hover:underline"
                    href={'tel:' + patient.emergencyContactPhone.replace(/\s/g, '')}
                  >
                    {patient.emergencyContactPhone}
                  </a>
                )}
              </div>
            )}
          </div>
        </section>
        <section id="allergies" className={panel + ' ' + (expanded ? '' : 'hidden md:block')}>
          <div className="flex min-h-14 items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <FiShield aria-hidden="true" className="text-brand-700" />
              Active allergies
            </h2>
            <button
              className={action}
              type="button"
              aria-label="Add allergy"
              onClick={onAddAllergy}
            >
              <FiPlus aria-hidden="true" />
              Add
            </button>
          </div>
          {allergies.length ? (
            <ul className="divide-y divide-slate-100 border-t border-slate-100 pb-1 text-sm">
              {allergies.map((item) => (
                <li key={item.id} className="py-3 wrap-anywhere">
                  <span className="font-semibold text-rose-800">
                    {item.customName || item.allergyMasterId || 'Selected allergy'}
                  </span>
                  <span className="ml-2 text-xs text-slate-500 capitalize">
                    {item.type.toLowerCase()}
                  </span>
                  {item.notes && <p className="mt-1 text-slate-600">{item.notes}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="pb-4 text-sm text-slate-500">No active allergies recorded.</p>
          )}
        </section>
      </aside>
      <VisitSummaries {...history} />
    </div>
  );
}

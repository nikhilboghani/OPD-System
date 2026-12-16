import { ViewAction, ViewIcon } from '@/shared/components/IconButton';
import { useAuthStore } from '@/features/auth/application/auth.store';
import { PatientTable } from './PatientTable';
import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiChevronDown, FiClock, FiFileText, FiSearch } from 'react-icons/fi';
import type { AppointmentOptions, ClinicalSetting, Visit } from '../infrastructure/clinical.api';
import { clinicalItemText } from './clinicalItemText';

export type VisitSummariesProps = {
  mode?: 'overview' | 'timeline' | 'prescriptions';
  visits: Visit[];
  options: AppointmentOptions;
  masters: Record<'complaints' | 'diagnoses' | 'treatments' | 'advice', ClinicalSetting[]>;
};

const statuses = {
  IN_PROGRESS: ['In progress', 'bg-amber-50 text-amber-900'],
  COMPLETED: ['Completed', 'bg-emerald-50 text-emerald-800'],
  CANCELLED: ['Cancelled', 'bg-rose-50 text-rose-800'],
};
const visitDate = (date: string) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const visitType = (visit: Visit) =>
  visit.visitType === 'FOLLOW_UP' ? 'Follow-up' : 'Consultation';
const batchSize = 5;

export function VisitSummaries({
  visits,
  options,
  masters,
  mode = 'overview',
}: VisitSummariesProps) {
  const prescriptions = mode === 'prescriptions';
  const timeline = mode === 'timeline';
  const heading = prescriptions
    ? 'Prescriptions'
    : timeline
      ? 'Completed visits'
      : 'Visit summaries';
  const [query, setQuery] = useState('');
  const [params, setParams] = useSearchParams();
  const [expanded, setExpanded] = useState<string>();
  const canOpenVisit = useAuthStore(
    (s) => s.currentUser?.role === 'ADMIN' || s.currentUser?.role === 'DOCTOR',
  );
  function search(value: string) {
    setQuery(value);
    setLimit(batchSize);
    setExpanded(undefined);
    if (params.has('page')) {
      const next = new URLSearchParams(params);
      next.delete('page');
      setParams(next, { replace: true });
    }
  }
  const [limit, setLimit] = useState(batchSize);
  const term = query.trim().toLowerCase();
  const matches = [...visits]
    .sort((a, b) => Date.parse(b.startedAt || b.createdAt) - Date.parse(a.startedAt || a.createdAt))
    .map((visit) => ({
      visit,
      date: visitDate(visit.startedAt || visit.createdAt),
      doctor: options.doctors.find((item) => item.id === visit.doctorId)?.name,
      branch: options.branches.find((item) => item.id === visit.branchId)?.name,
    }))
    .filter(
      ({ visit, date, doctor, branch }) =>
        !term ||
        [
          date,
          visit.visitNumber,
          doctor,
          branch,
          visitType(visit),
          statuses[visit.status][0],
          visit.reasonForVisit,
          visit.medicines?.map((item) => item.medicineName).join(' '),
          clinicalItemText(visit.diagnoses, masters.diagnoses),
          clinicalItemText(visit.complaints, masters.complaints),
          clinicalItemText(visit.treatments, masters.treatments),
          clinicalItemText(visit.advice, masters.advice),
        ]
          .join(' ')
          .toLowerCase()
          .includes(term),
    );
  const firstIndex = Math.max(
    0,
    matches.findIndex(({ visit }) => visit.status !== 'CANCELLED'),
  );
  const visibleCount = Math.max(limit, firstIndex + 1);
  return (
    <section id="summary" className="min-w-0 space-y-3 md:col-start-1 md:row-start-1">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 py-1 text-lg font-bold">
          <span className="sm:hidden">
            {prescriptions ? 'Prescriptions' : timeline ? 'Timeline' : 'Visits'}
          </span>
          <span className="hidden sm:inline">{heading}</span>
          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs text-brand-900">
            {term ? matches.length + ' / ' + visits.length : visits.length}
          </span>
        </h2>
        {visits.length > 1 && (
          <label
            className={
              mode === 'overview'
                ? 'relative w-[55%] max-w-56 sm:w-[48%]'
                : 'relative w-full sm:w-72'
            }
          >
            <FiSearch
              aria-hidden="true"
              className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-500"
            />
            <input
              type="search"
              aria-label="Search visits by date, visit number, diagnosis, medicine or doctor"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm"
              placeholder={prescriptions ? 'Search medicines or visits' : 'Search visits'}
              value={query}
              onChange={(event) => search(event.target.value)}
            />
          </label>
        )}
      </header>
      {!matches.length && (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center"
        >
          <FiFileText aria-hidden="true" className="mx-auto mb-3 size-7 text-brand-700" />
          <p className="font-semibold">
            {term
              ? 'No matching visits'
              : prescriptions
                ? 'No prescriptions yet'
                : timeline
                  ? 'No completed visits yet'
                  : 'No visits yet'}
          </p>
          {term ? (
            <button
              type="button"
              onClick={() => search('')}
              className="min-h-11 text-sm font-semibold text-brand-700"
            >
              Clear search
            </button>
          ) : (
            mode === 'overview' && (
              <p className="mt-1 text-sm text-slate-500">
                Use Start visit to record the first consultation.
              </p>
            )
          )}
        </div>
      )}
      {mode !== 'overview' && matches.length > 0 && (
        <PatientTable
          label={heading}
          records={matches}
          headings={
            <>
              <th scope="col" className="w-[32%] sm:w-[19%] xl:w-[15%]">
                Date / ID
              </th>
              <th scope="col" className="hidden xl:table-cell xl:w-[17%]">
                Doctor
              </th>
              <th scope="col">{prescriptions ? 'Medicines' : 'Diagnosis'}</th>
              <th scope="col" className="hidden sm:table-cell">
                {prescriptions ? 'Diagnosis' : 'Treatment'}
              </th>
              <th scope="col" className="hidden w-[17%] md:table-cell">
                {prescriptions ? 'Status' : 'Follow-up'}
              </th>
              <th scope="col" className="w-[5.75rem] text-center sm:w-28">
                Actions
              </th>
            </>
          }
          renderRow={({ visit, date, doctor, branch }) => {
            const [status, tone] = statuses[visit.status];
            const diagnosis = clinicalItemText(visit.diagnoses, masters.diagnoses);
            const medicines = visit.medicines
              ?.map((item) => [item.medicineName, item.strength].filter(Boolean).join(' '))
              .join(', ');
            const treatment = clinicalItemText(visit.treatments, masters.treatments);
            const open = expanded === visit.id;
            const action = prescriptions ? 'View prescription' : 'View visit';
            return (
              <Fragment key={visit.id}>
                <tr className={open ? 'bg-brand-50' : ''}>
                  <td>
                    <span className="block font-semibold tabular-nums">{date}</span>
                    <span className="block text-xs text-slate-500">{visit.visitNumber}</span>
                  </td>
                  <td className="hidden xl:table-cell">
                    <span className="block">{doctor || '—'}</span>
                    <span className="block text-xs text-slate-500">{branch}</span>
                  </td>
                  <td>
                    <span className="line-clamp-2 font-medium">
                      {prescriptions
                        ? medicines || 'None recorded'
                        : diagnosis === '-'
                          ? 'Not recorded'
                          : diagnosis}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {visitType(visit)}
                      {visit.status !== 'COMPLETED' && (
                        <span className="md:hidden"> · {status}</span>
                      )}
                    </span>
                  </td>
                  <td className="hidden sm:table-cell">
                    <span className="line-clamp-2">
                      {prescriptions ? diagnosis : treatment === '-' ? medicines || '—' : treatment}
                    </span>
                  </td>
                  <td className="hidden md:table-cell">
                    {prescriptions ? (
                      <span
                        className={
                          'inline-block rounded-full px-2.5 py-1 text-xs font-semibold ' + tone
                        }
                      >
                        {status}
                      </span>
                    ) : (
                      followUpLabel(visit.followUp) || '—'
                    )}
                  </td>
                  <td className="!px-0 !py-1">
                    <div className="flex items-center justify-center">
                      {(prescriptions || canOpenVisit) && (
                        <ViewAction
                          label={action + ' ' + visit.visitNumber}
                          to={'/app/visits/' + visit.id + (prescriptions ? '/prescription' : '')}
                        />
                      )}
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-label={'Visit details ' + visit.visitNumber}
                        onClick={() => setExpanded(open ? undefined : visit.id)}
                        title={open ? 'Collapse details' : 'Expand details'}
                        className="grid size-11 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-100 md:pointer-fine:size-9"
                      >
                        <FiChevronDown className={open ? 'size-4 rotate-180' : 'size-4'} />
                      </button>
                    </div>
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={6} className="!p-0 bg-white">
                      <p className="px-4 py-2 text-xs font-semibold text-slate-600 sm:px-5">
                        {[date, visit.visitNumber, doctor, branch, status]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <VisitBody visit={visit} masters={masters} mode={mode} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          }}
        />
      )}
      {mode === 'overview' &&
        matches.slice(0, visibleCount).map(({ visit, date, doctor, branch }) => {
          const [status, tone] = statuses[visit.status];
          const diagnoses = visit.diagnoses ?? [];
          const primary = diagnoses.find((item) => item.isPrimary) ?? diagnoses[0];
          const diagnosis = primary ? clinicalItemText([primary], masters.diagnoses) : '';
          const complaints = clinicalItemText(visit.complaints, masters.complaints);
          return (
            <details
              key={visit.id}
              open={visit.id === matches[firstIndex]?.visit.id}
              className="group min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm open:border-brand-200"
            >
              <summary className="flex cursor-pointer list-none items-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 gap-2 p-4 wrap-anywhere group-open:bg-brand-50/50 sm:px-5 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="font-bold tracking-tight">{date}</span>
                    <span className="text-sm font-medium text-slate-600">{visitType(visit)}</span>
                    <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + tone}>
                      {status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-slate-600">
                    {[visit.visitNumber, doctor, branch].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold group-open:hidden">
                    {diagnosis || visit.reasonForVisit || (complaints !== '-' ? complaints : '')}
                  </p>
                </div>
                <FiChevronDown
                  aria-hidden="true"
                  className="mt-1 size-5 shrink-0 text-brand-800 group-open:rotate-180"
                />
              </summary>
              <VisitBody visit={visit} masters={masters} mode={mode} />
            </details>
          );
        })}
      {mode === 'overview' && visibleCount < matches.length && (
        <button
          type="button"
          className="min-h-11 w-full rounded-xl border border-slate-200 bg-white text-sm font-semibold text-brand-700 hover:bg-brand-50"
          onClick={() => setLimit(visibleCount + batchSize)}
        >
          Show older visits ({matches.length - visibleCount})
        </button>
      )}
    </section>
  );
}

function followUpLabel(follow: Visit['followUp']) {
  const days = follow?.followUpAfterDays;
  return follow?.followUpDate
    ? visitDate(follow.followUpDate)
    : days != null
      ? 'After ' + days + (days === 1 ? ' day' : ' days')
      : follow?.followUpRequired
        ? 'Required, date pending'
        : '';
}

function VisitBody({
  visit,
  masters,
  mode,
}: {
  visit: Visit;
  masters: VisitSummariesProps['masters'];
  mode: VisitSummariesProps['mode'];
}) {
  const canOpenVisit = useAuthStore(
    (s) => s.currentUser?.role === 'ADMIN' || s.currentUser?.role === 'DOCTOR',
  );
  const prescriptions = mode === 'prescriptions';
  const diagnoses = visit.diagnoses ?? [];
  const primary = diagnoses.find((item) => item.isPrimary);
  const remaining = diagnoses.filter((item) => item !== primary);
  const complaints = clinicalItemText(visit.complaints, masters.complaints);
  const rows = [
    [
      primary ? 'Primary diagnosis' : 'Diagnosis',
      primary
        ? clinicalItemText([primary], masters.diagnoses)
        : clinicalItemText(remaining, masters.diagnoses),
    ],
    ['Additional diagnoses', primary && clinicalItemText(remaining, masters.diagnoses)],
    ['Reason for visit', visit.reasonForVisit !== complaints ? visit.reasonForVisit : undefined],
    ['Complaints', complaints],
    ['History', mode === 'timeline' ? visit.historyNotes : undefined],
    ['Treatment', clinicalItemText(visit.treatments, masters.treatments)],
    ['Advice', clinicalItemText(visit.advice, masters.advice)],
  ].filter(
    ([label, value]) =>
      value &&
      value !== '-' &&
      (!prescriptions || label?.toLowerCase().includes('diagnos') || label === 'Advice'),
  );
  const medicines = visit.medicines ?? [];
  const follow = visit.followUp;
  const next = followUpLabel(follow);
  return (
    <div className="border-t border-brand-100 px-4 text-sm wrap-anywhere sm:px-5">
      <dl className="divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-3 sm:grid-cols-[minmax(8rem,27%)_1fr] sm:gap-3">
            <dt className="font-medium text-slate-500">{label}</dt>
            <dd
              className={
                label === 'Primary diagnosis' || label === 'Diagnosis'
                  ? 'text-base font-bold text-brand-900'
                  : 'whitespace-pre-line'
              }
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {medicines.length > 0 && (
        <section className="border-t border-slate-100 py-3">
          <h3 className="font-medium text-slate-500">Medicines ({medicines.length})</h3>
          <ul className="mt-2 space-y-2">
            {medicines.map((item, index) => (
              <li key={index} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5">
                <span className="font-semibold">
                  {item.medicineName} {item.strength}
                </span>
                <span className="text-slate-600">
                  {[item.dosage, item.frequencyText, item.duration, item.instruction]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!rows.length && !medicines.length && !next && !follow?.followUpNotes && (
        <p className="py-4 text-slate-500">No summary recorded for this visit.</p>
      )}
      {(next || follow?.followUpNotes) && (
        <div className="my-2 rounded-xl bg-brand-50 p-3 text-brand-900">
          <p className="flex flex-wrap items-center gap-2">
            <FiClock aria-hidden="true" />
            Follow-up <strong>{next}</strong>
          </p>
          {follow?.followUpNotes && (
            <p className="mt-1 whitespace-pre-line">{follow.followUpNotes}</p>
          )}
        </div>
      )}
      <footer className="flex flex-wrap items-center justify-between gap-x-2 border-t border-slate-100 py-1 text-[13px] font-semibold sm:text-sm">
        {(visit.status === 'COMPLETED' ||
          medicines.length > 0 ||
          visit.advice?.length ||
          diagnoses.length > 0) && (
          <Link
            className="inline-flex min-h-11 items-center gap-1.5 text-brand-700 hover:underline"
            to={'/app/visits/' + visit.id + '/prescription'}
          >
            <ViewIcon /> View prescription
          </Link>
        )}
        {canOpenVisit && (
          <Link
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-brand-700 hover:underline"
            to={'/app/visits/' + visit.id}
          >
            <ViewIcon /> View visit
          </Link>
        )}
      </footer>
    </div>
  );
}

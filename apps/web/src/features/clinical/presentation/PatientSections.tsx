import { PatientTable } from './PatientTable';
import type { ReactNode } from 'react';
import { FiEdit2, FiMapPin, FiPhone, FiPlus, FiShield, FiTrash2, FiUser } from 'react-icons/fi';
import type { Patient, PatientAllergy, PatientNote } from '../infrastructure/clinical.api';

const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm wrap-anywhere';
const date = (value?: string) =>
  value &&
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const iconButton = 'grid size-11 place-items-center rounded-xl';
type ListActions<T> = { onAdd: () => void; onEdit: (item: T) => void; onRemove: (item: T) => void };

function SectionHeading({
  title,
  action,
  children,
  onClick,
}: {
  title: string;
  action: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <button
        type="button"
        onClick={onClick}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
      >
        {children}
        {action}
      </button>
    </header>
  );
}

function InfoGroup({
  title,
  icon,
  items,
}: {
  title: string;
  icon: ReactNode;
  items: [string, string | number | undefined][];
}) {
  return (
    <section className={card}>
      <h3 className="flex items-center gap-2 rounded-t-2xl bg-brand-50/70 px-4 py-3.5 font-bold text-brand-900">
        {icon}
        {title}
      </h3>
      <dl className="divide-y divide-slate-100 px-4 py-1 text-sm">
        {items.map(([label, value]) => (
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3" key={label}>
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-medium">
              {value ?? <span className="font-normal text-slate-500">Not recorded</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function PatientInformation({
  patient: p,
  onEdit,
}: {
  patient: Patient;
  onEdit: () => void;
}) {
  return (
    <section className="mt-4">
      <SectionHeading title="Patient details" action="Edit patient" onClick={onEdit}>
        <FiEdit2 aria-hidden="true" />
      </SectionHeading>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <InfoGroup
          title="Personal information"
          icon={<FiUser />}
          items={[
            ['Patient ID', p.patientNumber],
            ['Name', [p.firstName, p.lastName].filter(Boolean).join(' ')],
            ['Date of birth', date(p.dateOfBirth)],
            ['Age', p.age != null ? p.age + ' years' : undefined],
            ['Gender', p.gender.charAt(0) + p.gender.slice(1).toLowerCase()],
            ['Blood group', p.bloodGroup],
            ['Occupation', p.occupation],
            ['Referred by', p.referredBy],
            ['Registered', date(p.createdAt)],
            ['Status', p.isActive ? 'Active' : 'Inactive'],
          ]}
        />
        <div className="min-w-0 space-y-4">
          <InfoGroup
            title="Contact"
            icon={<FiPhone />}
            items={[
              ['Mobile', p.mobile],
              ['Alternate mobile', p.alternateMobile],
              ['Email', p.email],
            ]}
          />
          <InfoGroup
            title="Address"
            icon={<FiMapPin />}
            items={[
              ['Street', p.address],
              ['Locality', p.locality],
              ['City', p.city],
              ['State', p.state],
              ['PIN code', p.pincode],
            ]}
          />
          <InfoGroup
            title="Emergency contact"
            icon={<FiShield />}
            items={[
              ['Name', p.emergencyContactName],
              ['Phone', p.emergencyContactPhone],
            ]}
          />
        </div>
      </div>
    </section>
  );
}

function Actions({
  kind,
  edit,
  remove,
}: {
  kind: 'allergy' | 'note';
  edit: () => void;
  remove?: () => void;
}) {
  return (
    <div className="flex shrink-0 justify-center">
      <button
        className={iconButton + ' text-brand-700 hover:bg-brand-50'}
        type="button"
        aria-label={'Edit ' + kind}
        onClick={edit}
      >
        <FiEdit2 />
      </button>
      {remove && (
        <button
          type="button"
          className={iconButton + ' text-rose-700 hover:bg-rose-50'}
          aria-label={kind === 'note' ? 'Delete note' : 'Deactivate allergy'}
          onClick={remove}
        >
          <FiTrash2 />
        </button>
      )}
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className={card + ' p-10 text-center text-sm text-slate-500'}>{children}</p>;
}

export function AllergyList({
  allergies,
  onAdd,
  onEdit,
  onRemove,
}: ListActions<PatientAllergy> & { allergies: PatientAllergy[] }) {
  return (
    <section className="mt-4">
      <SectionHeading title="Allergies" action="Add allergy" onClick={onAdd}>
        <FiPlus aria-hidden="true" />
      </SectionHeading>
      {!allergies.length && <Empty>No allergies recorded.</Empty>}
      {allergies.length > 0 && (
        <PatientTable
          label="Allergies"
          records={[...allergies].sort((a, b) => Number(b.isActive) - Number(a.isActive))}
          headings={
            <>
              <th scope="col" className="sm:w-[25%]">
                Allergy
              </th>
              <th scope="col" className="hidden sm:table-cell">
                Reaction / notes
              </th>
              <th scope="col" className="hidden w-[18%] md:table-cell">
                Added
              </th>
              <th scope="col" className="w-20 sm:w-28">
                Status
              </th>
              <th scope="col" className="w-[5.75rem] text-center sm:w-28">
                Actions
              </th>
            </>
          }
          renderRow={(a) => (
            <tr key={a.id}>
              <td>
                <span className="block font-semibold">
                  {a.customName || a.allergyMasterId || 'Selected allergy'}
                </span>
                <span className="block text-xs text-slate-500 capitalize">
                  {a.type.toLowerCase()}
                </span>
                {a.notes && (
                  <span className="mt-1 block whitespace-pre-wrap sm:hidden">{a.notes}</span>
                )}
                {a.createdAt && (
                  <span className="mt-1 block text-xs text-slate-500 md:hidden">
                    {date(a.createdAt)}
                  </span>
                )}
              </td>
              <td className="hidden whitespace-pre-wrap sm:table-cell">{a.notes || '—'}</td>
              <td className="hidden md:table-cell">{date(a.createdAt) || '—'}</td>
              <td>
                <span
                  className={
                    'inline-block rounded-full px-2 py-1 text-xs font-semibold ' +
                    (a.isActive ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-600')
                  }
                >
                  {a.isActive ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td className="!px-0 !py-1">
                <Actions
                  kind="allergy"
                  edit={() => onEdit(a)}
                  remove={a.isActive ? () => onRemove(a) : undefined}
                />
              </td>
            </tr>
          )}
        />
      )}
    </section>
  );
}

export function NoteList({
  notes,
  onAdd,
  onEdit,
  onRemove,
}: ListActions<PatientNote> & { notes: PatientNote[] }) {
  return (
    <section className="mt-4">
      <SectionHeading title="Patient notes" action="Add note" onClick={onAdd}>
        <FiPlus aria-hidden="true" />
      </SectionHeading>
      {!notes.length && <Empty>No notes recorded.</Empty>}
      {notes.length > 0 && (
        <PatientTable
          label="Patient notes"
          records={notes}
          headings={
            <>
              <th scope="col" className="hidden w-[20%] sm:table-cell">
                Date
              </th>
              <th scope="col" className="hidden w-[22%] sm:table-cell">
                Author
              </th>
              <th scope="col">Note</th>
              <th scope="col" className="w-[5.75rem] text-center sm:w-28">
                Actions
              </th>
            </>
          }
          renderRow={(note) => (
            <tr key={note.id}>
              <td className="hidden sm:table-cell">{date(note.createdAt) || '—'}</td>
              <td className="hidden font-medium sm:table-cell">
                {note.authorName ?? note.createdBy}
              </td>
              <td>
                <span className="mb-1 block text-xs font-semibold text-slate-500 sm:hidden">
                  {[date(note.createdAt), note.authorName ?? note.createdBy]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="block whitespace-pre-wrap">{note.note}</span>
              </td>
              <td className="!px-0 !py-1">
                <Actions kind="note" edit={() => onEdit(note)} remove={() => onRemove(note)} />
              </td>
            </tr>
          )}
        />
      )}
    </section>
  );
}

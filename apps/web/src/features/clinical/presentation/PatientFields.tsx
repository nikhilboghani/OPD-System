import { FieldError } from '@/shared/components/FieldError';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { SearchSelect } from '@/shared/components/SearchSelect';
import type { FieldErrors } from '@/shared/utils/form-validation';
import type { CreatePatientInput } from '../infrastructure/clinical.api';
import { PatientPhotoField } from './PatientPhotoField';

type Field = Exclude<keyof CreatePatientInput, 'allowDuplicate'>;
type PatientFieldsProps = {
  form: CreatePatientInput;
  errors: FieldErrors;
  update: (key: Field, value: string | number | undefined) => void;
  onPhotoError: (message: string) => void;
};

const formInitials = (form: CreatePatientInput) =>
  `${form.firstName?.trim().charAt(0) ?? ''}${form.lastName?.trim().charAt(0) ?? ''}`.toUpperCase() ||
  'PT';

export function PatientFields({ form, errors, update, onPhotoError }: PatientFieldsProps) {
  return (
    <div className="grid grid-cols-1 items-start gap-x-3 gap-y-4 min-[360px]:grid-cols-2 sm:gap-4">
      <div className="col-span-full">
        <PatientPhotoField
          initials={formInitials(form)}
          name={`${form.firstName} ${form.lastName ?? ''}`.trim() || 'Patient'}
          onChange={(value) => update('profilePhoto', value)}
          onError={onPhotoError}
          value={form.profilePhoto}
        />
        <FieldError message={errors.profilePhoto} />
      </div>
      <h3 className="col-span-full mt-1 flex items-center gap-3 text-base font-bold tracking-tight text-brand-900 after:h-px after:flex-1 after:bg-brand-100">
        Personal details
      </h3>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        First Name <RequiredMark />
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="First name"
          value={form.firstName}
          onChange={(event) => update('firstName', event.target.value)}
        />
        <FieldError message={errors.firstName} />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        Last Name
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="Last name"
          value={form.lastName ?? ''}
          onChange={(event) => update('lastName', event.target.value)}
        />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        Gender <RequiredMark />
        <SearchSelect
          label="Gender"
          required
          value={form.gender}
          options={['MALE', 'FEMALE', 'OTHER']}
          onChange={(value) => update('gender', value)}
        />
        <FieldError message={errors.gender} />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        Age
        <input
          inputMode="numeric"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          max="130"
          min="0"
          type="number"
          placeholder="Age in years"
          value={form.age ?? ''}
          onChange={(event) =>
            update('age', event.target.value ? Number(event.target.value) : undefined)
          }
        />
        <FieldError message={errors.age} />
      </label>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Date of Birth
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          type="date"
          value={form.dateOfBirth ?? ''}
          onChange={(event) => update('dateOfBirth', event.target.value)}
        />
      </label>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Blood Group
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="e.g. O+"
          value={form.bloodGroup ?? ''}
          onChange={(event) => update('bloodGroup', event.target.value)}
        />
      </label>
      <h3 className="col-span-full mt-1 flex items-center gap-3 text-base font-bold tracking-tight text-brand-900 after:h-px after:flex-1 after:bg-brand-100">
        Contact and address
      </h3>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Mobile <RequiredMark />
        <div className="mt-1">
          <PhoneInput value={form.mobile} onChange={(value) => update('mobile', value)} />
        </div>
        <FieldError message={errors.mobile} />
      </label>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Alternate Mobile
        <div className="mt-1">
          <PhoneInput
            label="Alternate mobile"
            value={form.alternateMobile ?? ''}
            onChange={(value) => update('alternateMobile', value)}
          />
        </div>
      </label>
      <label className="min-w-0 col-span-full text-sm font-medium text-slate-700">
        Email
        <input
          type="email"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="name@example.com"
          value={form.email ?? ''}
          onChange={(event) => update('email', event.target.value)}
        />
        <FieldError message={errors.email} />
      </label>
      <label className="min-w-0 col-span-full text-sm font-medium text-slate-700">
        Address
        <textarea
          className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="House number, building and street"
          value={form.address ?? ''}
          onChange={(event) => update('address', event.target.value)}
        />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        Locality
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="Area name"
          value={form.locality ?? ''}
          onChange={(event) => update('locality', event.target.value)}
        />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        City
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="Enter city"
          value={form.city ?? ''}
          onChange={(event) => update('city', event.target.value)}
        />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        State
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="State or UT"
          value={form.state ?? ''}
          onChange={(event) => update('state', event.target.value)}
        />
      </label>
      <label className="min-w-0 text-sm font-medium text-slate-700">
        Pincode
        <input
          inputMode="numeric"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="e.g. 380001"
          value={form.pincode ?? ''}
          onChange={(event) => update('pincode', event.target.value)}
        />
      </label>
      <h3 className="col-span-full mt-1 flex items-center gap-3 text-base font-bold tracking-tight text-brand-900 after:h-px after:flex-1 after:bg-brand-100">
        Additional details
      </h3>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Occupation
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="e.g. Teacher"
          value={form.occupation ?? ''}
          onChange={(event) => update('occupation', event.target.value)}
        />
      </label>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Referred By
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="Referring doctor or clinic"
          value={form.referredBy ?? ''}
          onChange={(event) => update('referredBy', event.target.value)}
        />
      </label>
      <h3 className="col-span-full mt-1 flex items-center gap-3 text-base font-bold tracking-tight text-brand-900 after:h-px after:flex-1 after:bg-brand-100">
        Emergency contact
      </h3>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Emergency Contact Name
        <input
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
          placeholder="Full name of contact"
          value={form.emergencyContactName ?? ''}
          onChange={(event) => update('emergencyContactName', event.target.value)}
        />
      </label>
      <label className="min-w-0 col-span-full sm:col-span-1 text-sm font-medium text-slate-700">
        Emergency Contact Phone
        <div className="mt-1">
          <PhoneInput
            label="Emergency phone"
            value={form.emergencyContactPhone ?? ''}
            onChange={(value) => update('emergencyContactPhone', value)}
          />
        </div>
      </label>
    </div>
  );
}

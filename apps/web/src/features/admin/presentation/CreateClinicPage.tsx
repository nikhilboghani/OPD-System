import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { FieldError } from '@/shared/components/FieldError';
import { AddIcon, DeleteIcon } from '@/shared/components/IconButton';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { clinicFormSchema, getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import { adminApi, type CreateClinicInput } from '../infrastructure/admin.api';

const emptyBranch = { name: '', address: '', phone: '' };
const clinicFieldLabels: Record<keyof Omit<CreateClinicInput, 'branches'>, string> = {
  name: 'Name',
  phone: 'Phone',
  email: 'Email',
  registrationNumber: 'Registration Number',
  address: 'Address',
};

export const CreateClinicPage = () => {
  const navigate = useNavigate();
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [form, setForm] = useState<CreateClinicInput>({
    name: '',
    phone: '',
    email: '',
    registrationNumber: '',
    address: '',
    branches: [emptyBranch],
  });

  const clearFieldError = (field: string) =>
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });

  const updateField = (field: keyof Omit<CreateClinicInput, 'branches'>, value: string) => {
    clearFieldError(field);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateBranch = (index: number, field: keyof typeof emptyBranch, value: string) => {
    clearFieldError(`branches.${index}.${field}`);
    setForm((current) => ({
      ...current,
      branches: current.branches.map((branch, branchIndex) =>
        branchIndex === index ? { ...branch, [field]: value } : branch,
      ),
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const parsed = clinicFormSchema.safeParse(form);

      if (!parsed.success) {
        setFieldErrors(getZodFieldErrors(parsed.error));
        return;
      }

      setFieldErrors({});
      const response = await adminApi.createClinic(parsed.data);
      showSuccess('Clinic created successfully');
      navigate(`/admin/clinics/${response.data.clinic.id}`);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to create clinic. Please check the form and try again.'));
    }
  };

  return (
    <form className="max-w-4xl rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5" noValidate onSubmit={handleSubmit}>
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-semibold">Create Clinic</h1>
        <p className="mt-1 text-sm text-slate-500">Add clinic details and at least one branch.</p>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {(['name', 'phone', 'email', 'registrationNumber', 'address'] as const).map((field) => (
          <label className="block text-sm font-medium text-slate-700" key={field}>
            {clinicFieldLabels[field]}
            {field === 'name' || field === 'phone' ? <RequiredMark /> : null}
            {field === 'phone' ? (
              <div className="mt-2">
                <PhoneInput
                  placeholder={clinicFieldLabels[field]}
                  required
                  value={form[field] ?? ''}
                  onChange={(value) => updateField(field, value)}
                />
              </div>
            ) : (
              <input
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2"
                type={field === 'email' ? 'email' : 'text'}
                value={form[field] ?? ''}
                onChange={(event) => updateField(field, event.target.value)}
                required={field === 'name'}
              />
            )}
            <FieldError message={fieldErrors[field]} />
          </label>
        ))}
      </div>
      <h2 className="mt-6 text-base font-semibold">Branches</h2>
      <div className="mt-3 space-y-3">
        {form.branches.map((branch, index) => (
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4" key={index}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-800">Branch {index + 1}</p>
              {form.branches.length > 1 ? (
                <button
                  className="inline-flex items-center gap-2 rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, branches: current.branches.filter((_, branchIndex) => branchIndex !== index) }))}
                >
                  <DeleteIcon /> Remove
                </button>
              ) : null}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Branch Name
                <RequiredMark />
                <input className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2" placeholder="Branch Name" value={branch.name} onChange={(event) => updateBranch(index, 'name', event.target.value)} required />
                <FieldError message={fieldErrors[`branches.${index}.name`]} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <div className="mt-1">
                  <PhoneInput
                    placeholder="Phone"
                    value={branch.phone ?? ''}
                    onChange={(value) => updateBranch(index, 'phone', value)}
                  />
                </div>
                <FieldError message={fieldErrors[`branches.${index}.phone`]} />
              </label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">
                Address
                <RequiredMark />
                <input className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2" placeholder="Address" value={branch.address} onChange={(event) => updateBranch(index, 'address', event.target.value)} required />
                <FieldError message={fieldErrors[`branches.${index}.address`]} />
              </label>
            </div>
          </div>
        ))}
      </div>
      <button className="mt-4 inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium" type="button" onClick={() => setForm((current) => ({ ...current, branches: [...current.branches, emptyBranch] }))}>
        <AddIcon /> Add Branch
      </button>
      <button className="mt-5 block rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white" type="submit">
        Create Clinic
      </button>
    </form>
  );
};

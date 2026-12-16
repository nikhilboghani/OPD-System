import { clinicPlaceholders } from './formPlaceholders';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { FieldError } from '@/shared/components/FieldError';
import { AddIcon, DeleteIcon } from '@/shared/components/IconButton';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  clinicFormSchema,
  getZodFieldErrors,
  type FieldErrors,
} from '@/shared/utils/form-validation';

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
      showError(
        getApiErrorMessage(error, 'Unable to create clinic. Please check the form and try again.'),
      );
    }
  };

  return (
    <form
      className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="border-b border-slate-200 pb-3">
        <h1 className="text-base font-semibold sm:text-lg">Create Clinic</h1>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {(['name', 'phone', 'email', 'registrationNumber', 'address'] as const).map((field) => (
          <label
            className={
              'block min-w-0 text-sm font-medium text-slate-700' +
              (field === 'address' ? ' sm:col-span-2' : '')
            }
            key={field}
          >
            {clinicFieldLabels[field]}
            {field === 'name' || field === 'phone' ? <RequiredMark /> : null}
            {field === 'phone' ? (
              <div className="mt-2">
                <PhoneInput
                  label="Clinic phone"
                  required
                  value={form[field] ?? ''}
                  onChange={(value) => updateField(field, value)}
                />
              </div>
            ) : (
              <input
                className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2"
                placeholder={clinicPlaceholders[field]}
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
      <h2 className="mt-5 text-base font-semibold">Branches</h2>
      <div className="mt-3 space-y-3">
        {form.branches.map((branch, index) => (
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:p-4" key={index}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-800">Branch {index + 1}</p>
              {form.branches.length > 1 ? (
                <button
                  aria-label={`Remove branch ${index + 1}`}
                  className="grid h-9 w-9 place-items-center rounded-md border border-rose-200 text-rose-700 hover:bg-rose-50"
                  type="button"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      branches: current.branches.filter((_, branchIndex) => branchIndex !== index),
                    }))
                  }
                  title="Remove branch"
                >
                  <DeleteIcon />
                </button>
              ) : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Branch Name
                <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                  placeholder="Enter branch name"
                  value={branch.name}
                  onChange={(event) => updateBranch(index, 'name', event.target.value)}
                  required
                />
                <FieldError message={fieldErrors[`branches.${index}.name`]} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Phone
                <div className="mt-1">
                  <PhoneInput
                    label="Branch phone"
                    value={branch.phone ?? ''}
                    onChange={(value) => updateBranch(index, 'phone', value)}
                  />
                </div>
                <FieldError message={fieldErrors[`branches.${index}.phone`]} />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Address
                <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                  placeholder={clinicPlaceholders.address}
                  value={branch.address}
                  onChange={(event) => updateBranch(index, 'address', event.target.value)}
                  required
                />
                <FieldError message={fieldErrors[`branches.${index}.address`]} />
              </label>
            </div>
          </div>
        ))}
      </div>
      <button
        className="mt-4 inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium"
        type="button"
        onClick={() =>
          setForm((current) => ({ ...current, branches: [...current.branches, emptyBranch] }))
        }
      >
        <AddIcon /> Add Branch
      </button>
      <button
        className="mt-5 block rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white"
        type="submit"
      >
        Create Clinic
      </button>
    </form>
  );
};

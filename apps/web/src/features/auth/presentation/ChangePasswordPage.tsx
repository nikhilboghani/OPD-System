import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiCheckCircle, FiCircle, FiEye, FiEyeOff, FiShield } from 'react-icons/fi';
import axios from 'axios';
import type { ApiErrorResponse } from '@proctology-opd/shared';

import { FieldError } from '@/shared/components/FieldError';
import { Loader } from '@/shared/components/Loader';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  changePasswordFormSchema,
  getZodFieldErrors,
  passwordRequirements,
  type FieldErrors,
} from '@/shared/utils/form-validation';

import { useAuthStore } from '../application/auth.store';

const fields = [
  {
    name: 'currentPassword',
    label: 'Current password',
    placeholder: 'Enter your current password',
  },
  { name: 'newPassword', label: 'New password', placeholder: 'Create a new password' },
  {
    name: 'confirmNewPassword',
    label: 'Confirm new password',
    placeholder: 'Re-enter your new password',
  },
] as const;
type Field = (typeof fields)[number]['name'];

export const ChangePasswordPage = () => {
  const navigate = useNavigate();
  const changePassword = useAuthStore((state) => state.changePassword);
  const showSuccess = useToastStore((state) => state.success);
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [visible, setVisible] = useState<Partial<Record<Field, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const password = form.newPassword.trim();
  const matches = password.length > 0 && password === form.confirmNewPassword.trim();

  const updateField = (field: Field, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next._form;
      if (field === 'newPassword') delete next.confirmNewPassword;
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const element = event.currentTarget;
    function report(errors: FieldErrors) {
      setFieldErrors(errors);
      const invalid = fields.find(({ name }) => errors[name]);
      if (invalid) element.querySelector<HTMLInputElement>('#' + invalid.name)?.focus();
    }
    const parsed = changePasswordFormSchema.safeParse(form);
    if (!parsed.success) {
      report(getZodFieldErrors(parsed.error));
      return;
    }

    setFieldErrors({});
    setSaving(true);
    setVisible({});
    try {
      await changePassword(
        parsed.data.currentPassword,
        parsed.data.newPassword,
        parsed.data.confirmNewPassword,
      );
      showSuccess('Password changed. Sign in again with your new password.');
      navigate('/login', { replace: true });
    } catch (error) {
      const code = axios.isAxiosError<ApiErrorResponse>(error)
        ? error.response?.data.code
        : undefined;
      const field =
        code === 'INVALID_CURRENT_PASSWORD'
          ? 'currentPassword'
          : code === 'WEAK_PASSWORD'
            ? 'newPassword'
            : '_form';
      report({
        [field]: getApiErrorMessage(error, 'Unable to update your password. Please try again.'),
      });
      setSaving(false);
    }
  };

  return (
    <form
      className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm sm:mt-4 lg:mt-8"
      noValidate
      aria-busy={saving}
      onSubmit={handleSubmit}
    >
      <header className="flex items-start gap-3 border-b border-slate-200 bg-linear-to-r from-brand-50 to-white p-4 sm:gap-4 sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-700 text-white shadow-sm sm:size-12">
          <FiShield className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
            Change password
          </h1>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            Changing your password signs you out on all devices.
          </p>
        </div>
      </header>
      <div className="space-y-5 p-4 sm:p-6">
        {fields.map(({ name, label, placeholder }) => {
          const shown = visible[name];
          const error = fieldErrors[name];
          const hint =
            name === 'newPassword'
              ? 'password-rules'
              : name === 'confirmNewPassword'
                ? 'password-match'
                : '';
          return (
            <div key={name}>
              <label htmlFor={name} className="block text-sm font-semibold text-slate-800">
                {label}
                <RequiredMark />
              </label>
              <div className="relative mt-2">
                <input
                  id={name}
                  name={name}
                  className="h-12 w-full rounded-xl border border-slate-300 bg-white pr-12 pl-3.5 text-base aria-invalid:border-rose-600"
                  type={shown ? 'text' : 'password'}
                  autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder={placeholder}
                  value={form[name]}
                  onChange={(event) => updateField(name, event.target.value)}
                  readOnly={saving}
                  aria-invalid={!!error}
                  aria-describedby={
                    [hint, error && name + '-error'].filter(Boolean).join(' ') || undefined
                  }
                  required
                />
                <button
                  type="button"
                  disabled={saving}
                  aria-label={(shown ? 'Hide ' : 'Show ') + label.toLowerCase()}
                  onClick={() => setVisible((current) => ({ ...current, [name]: !current[name] }))}
                  className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-lg text-slate-500 hover:text-brand-700"
                >
                  {shown ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
                </button>
              </div>
              {error && (
                <div id={name + '-error'}>
                  <FieldError message={error} />
                </div>
              )}
              {name === 'newPassword' && (
                <ul
                  id="password-rules"
                  aria-label="Password requirements"
                  className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-medium sm:text-[13px]"
                >
                  {passwordRequirements.map(({ label: rule, test }) => {
                    const met = test(password);
                    const Icon = met ? FiCheckCircle : FiCircle;
                    return (
                      <li
                        key={rule}
                        className={
                          'flex items-center gap-1.5 ' + (met ? 'text-brand-700' : 'text-slate-600')
                        }
                      >
                        <Icon
                          aria-hidden="true"
                          className={'size-3.5 ' + (met ? '' : 'text-slate-400')}
                        />
                        <span className="sr-only">{met ? 'Met, ' : 'Required, '}</span>
                        {rule}
                      </li>
                    );
                  })}
                </ul>
              )}
              {name === 'confirmNewPassword' && (
                <div id="password-match" role="status">
                  {matches && !error && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                      <FiCheckCircle aria-hidden="true" />
                      Passwords match
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <FieldError message={fieldErrors._form} />
        <button
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-70"
          disabled={saving}
          type="submit"
        >
          {saving && <Loader className="size-4" />}
          {saving ? 'Updating password…' : 'Update password'}
        </button>
      </div>
    </form>
  );
};

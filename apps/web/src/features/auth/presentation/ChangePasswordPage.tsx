import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { FieldError } from '@/shared/components/FieldError';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  changePasswordFormSchema,
  getZodFieldErrors,
  type FieldErrors,
} from '@/shared/utils/form-validation';

import { useAuthStore } from '../application/auth.store';

export const ChangePasswordPage = () => {
  const navigate = useNavigate();
  const changePassword = useAuthStore((state) => state.changePassword);
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const clearFieldError = (field: string) =>
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });

  const updateField = (field: keyof typeof form, value: string) => {
    clearFieldError(field);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const parsed = changePasswordFormSchema.safeParse(form);

      if (!parsed.success) {
        setFieldErrors(getZodFieldErrors(parsed.error));
        return;
      }

      setFieldErrors({});
      await changePassword(
        parsed.data.currentPassword,
        parsed.data.newPassword,
        parsed.data.confirmNewPassword,
      );
      showSuccess('Password changed successfully. Please login again.');
      navigate('/login', { replace: true });
    } catch (error) {
      showError(
        getApiErrorMessage(
          error,
          'Unable to change password. Check the current password and policy.',
        ),
      );
    }
  };

  return (
    <form
      className="max-w-lg rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      noValidate
      onSubmit={handleSubmit}
    >
      <h1 className="text-base font-semibold sm:text-lg">Change Password</h1>
      {(['currentPassword', 'newPassword', 'confirmNewPassword'] as const).map((field) => (
        <label className="mt-4 block text-sm font-medium text-slate-700" key={field}>
          {field === 'currentPassword'
            ? 'Current Password'
            : field === 'newPassword'
              ? 'New Password'
              : 'Confirm New Password'}
          <RequiredMark />
          <input
            className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2"
            type="password"
            value={form[field]}
            onChange={(event) => updateField(field, event.target.value)}
            required
          />
          <FieldError message={fieldErrors[field]} />
        </label>
      ))}
      <button
        className="mt-5 rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white"
        type="submit"
      >
        Change Password
      </button>
    </form>
  );
};

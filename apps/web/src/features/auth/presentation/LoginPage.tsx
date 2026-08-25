import { FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { UserRole } from '@proctology-opd/shared';

import { FieldError } from '@/shared/components/FieldError';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors, loginFormSchema } from '@/shared/utils/form-validation';

import { useAuthStore } from '../application/auth.store';

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, isAuthenticated, login } = useAuthStore();
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setSubmitting] = useState(false);

  if (isAuthenticated && currentUser) {
    return <Navigate to={currentUser.role === UserRole.SUPER_ADMIN ? '/admin' : '/app'} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);

    try {
      const parsed = loginFormSchema.safeParse({ username, password });

      if (!parsed.success) {
        setFieldErrors(getZodFieldErrors(parsed.error));
        return;
      }

      setFieldErrors({});
      await login(parsed.data.username, parsed.data.password);
      showSuccess('Signed in successfully');
      const user = useAuthStore.getState().currentUser;
      const fallback = user?.role === UserRole.SUPER_ADMIN ? '/admin' : '/app';
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from ?? fallback, { replace: true });
    } catch (error) {
      showError(getApiErrorMessage(error, 'Invalid username or password'));
    } finally {
      setSubmitting(false);
    }
  };

  const clearFieldError = (field: string) =>
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-8 text-slate-950">
      <form className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-6 shadow-sm" noValidate onSubmit={handleSubmit}>
        <h1 className="text-2xl font-semibold">OPD Login</h1>
        <label className="mt-6 block text-sm font-medium text-slate-700">
          Username
          <RequiredMark />
          <input className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" value={username} onChange={(event) => { clearFieldError('username'); setUsername(event.target.value); }} required />
          <FieldError message={fieldErrors.username} />
        </label>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Password
          <RequiredMark />
          <input className="mt-2 w-full rounded-md border border-slate-300 px-3 py-2" type="password" value={password} onChange={(event) => { clearFieldError('password'); setPassword(event.target.value); }} required />
          <FieldError message={fieldErrors.password} />
        </label>
        <button className="mt-5 w-full rounded-md bg-teal-700 px-4 py-2 font-medium text-white disabled:opacity-60" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Signing in' : 'Login'}
        </button>
        <Link className="mt-4 block text-sm font-medium text-teal-700" to="/forgot-password">
          Forgot Password?
        </Link>
      </form>
    </main>
  );
};

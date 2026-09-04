import { FormEvent, useState } from 'react';
import { FaArrowRight, FaHospital, FaShieldAlt, FaUserMd } from 'react-icons/fa';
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
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <section className="mx-auto grid min-h-screen w-full max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 md:grid-cols-[0.95fr_1.05fr] lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
        <div className="hidden md:block">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-3 rounded-full border border-teal-100 bg-white px-4 py-2 text-sm font-semibold text-teal-800 shadow-sm">
              <FaHospital aria-hidden="true" className="h-4 w-4" />
              OPD Clinic Workspace
            </div>
            <h1 className="mt-6 text-3xl font-semibold leading-tight text-slate-950 lg:text-5xl">
              Manage clinic access with clarity and control.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">
              Secure sign in for system admins, clinic admins, doctors, and reception teams.
            </p>
            <div className="mt-8 hidden max-w-lg gap-3 lg:grid lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-teal-50 text-teal-700">
                  <FaShieldAlt aria-hidden="true" className="h-4 w-4" />
                </div>
                <p className="mt-3 text-sm font-semibold">Protected Access</p>
                <p className="mt-1 text-sm leading-6 text-slate-500">Role based workspace routing after login.</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-blue-50 text-blue-700">
                  <FaUserMd aria-hidden="true" className="h-4 w-4" />
                </div>
                <p className="mt-3 text-sm font-semibold">Clinic Ready</p>
                <p className="mt-1 text-sm leading-6 text-slate-500">Designed for daily OPD staff workflows.</p>
              </div>
            </div>
          </div>
        </div>

        <form className="mx-auto w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-7" noValidate onSubmit={handleSubmit}>
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">
              OPD
            </div>
            <div>
              <p className="text-xl font-semibold">Sign In</p>
              <p className="mt-1 text-sm text-slate-500">Access your OPD workspace</p>
            </div>
          </div>

          <label className="mt-7 block text-sm font-medium text-slate-700">
            Username
            <RequiredMark />
            <input
              autoComplete="username"
              className="mt-2 w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              value={username}
              onChange={(event) => {
                clearFieldError('username');
                setUsername(event.target.value);
              }}
              required
            />
            <FieldError message={fieldErrors.username} />
          </label>

          <label className="mt-4 block text-sm font-medium text-slate-700">
            Password
            <RequiredMark />
            <input
              autoComplete="current-password"
              className="mt-2 w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              type="password"
              value={password}
              onChange={(event) => {
                clearFieldError('password');
                setPassword(event.target.value);
              }}
              required
            />
            <FieldError message={fieldErrors.password} />
          </label>

          <button className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Signing in' : 'Login'}
            <FaArrowRight aria-hidden="true" className="h-4 w-4" />
          </button>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <Link className="font-medium text-teal-700 hover:text-teal-800" to="/forgot-password">
              Forgot Password?
            </Link>
            <span className="text-slate-500">System and clinic users</span>
          </div>
        </form>
      </section>
    </main>
  );
};

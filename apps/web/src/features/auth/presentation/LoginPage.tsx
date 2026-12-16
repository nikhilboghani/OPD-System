import { FormEvent, useState } from 'react';
import { FiArrowRight, FiEye, FiEyeOff, FiLock, FiUser } from 'react-icons/fi';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { UserRole } from '@proctology-opd/shared';
import { AuthLayout } from './AuthLayout';

import { FieldError } from '@/shared/components/FieldError';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  getZodFieldErrors,
  type FieldErrors,
  loginFormSchema,
} from '@/shared/utils/form-validation';

import { useAuthStore } from '../application/auth.store';

export const LoginPage = () => {
  const location = useLocation();
  const { currentUser, isAuthenticated, login } = useAuthStore();
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);
  const [username, setUsername] = useState('');
  const [visible, setVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setSubmitting] = useState(false);

  if (isAuthenticated && currentUser) {
    const home = currentUser.role === UserRole.SUPER_ADMIN ? '/admin' : '/app';
    const from = location.state?.from;
    const path = from?.pathname;
    const allowed = typeof path === 'string' && (path === home || path.startsWith(home + '/'));
    return (
      <Navigate
        to={allowed ? { pathname: path, search: from.search, hash: from.hash } : home}
        replace
      />
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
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
    <AuthLayout>
      <form noValidate onSubmit={handleSubmit}>
        <h1 className="text-center text-[1.875rem] font-bold leading-tight tracking-[-0.04em] sm:text-[2rem]">
          Welcome back
        </h1>
        <p className="mt-2 text-center text-[0.9375rem] text-slate-600">
          Sign in to your clinic workspace.
        </p>

        <div className="mt-7">
          <div className="flex items-center justify-between text-sm font-semibold">
            <label htmlFor="username">Username</label>
          </div>
          <div className="relative mt-2">
            <FiUser
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg text-slate-500"
              aria-hidden="true"
            />
            <input
              id="username"
              aria-invalid={Boolean(fieldErrors.username)}
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="username"
              placeholder="Enter your username"
              className="h-13 w-full rounded-xl border border-slate-300 bg-white pl-12 pr-3 text-base aria-invalid:border-rose-600 focus:border-brand-700 focus:ring-3 focus:ring-brand-100"
              value={username}
              onChange={(event) => {
                clearFieldError('username');
                setUsername(event.target.value);
              }}
              required
            />
          </div>
          <FieldError message={fieldErrors.username} />
        </div>
        <div className="mt-5">
          <div className="flex items-center justify-between text-sm font-semibold">
            <label htmlFor="password">Password</label>
            <Link className="-my-2 py-2 text-brand-700 hover:underline" to="/forgot-password">
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-2">
            <FiLock
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg text-slate-500"
              aria-hidden="true"
            />
            <input
              id="password"
              aria-invalid={Boolean(fieldErrors.password)}
              autoComplete="current-password"
              type={visible ? 'text' : 'password'}
              placeholder="Enter your password"
              className="h-13 w-full rounded-xl border border-slate-300 bg-white px-12 text-base aria-invalid:border-rose-600 focus:border-brand-700 focus:ring-3 focus:ring-brand-100"
              value={password}
              onChange={(event) => {
                clearFieldError('password');
                setPassword(event.target.value);
              }}
              required
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={visible ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-lg text-slate-500 hover:text-brand-700"
            >
              {visible ? <FiEyeOff /> : <FiEye />}
            </button>
          </div>
          <FieldError message={fieldErrors.password} />
        </div>
        <button
          className="mt-7 flex h-13 w-full items-center justify-center gap-3 rounded-xl bg-brand-700 font-semibold text-white shadow-md shadow-brand-700/15 transition hover:bg-brand-800 disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'} <FiArrowRight aria-hidden="true" />
        </button>
      </form>
    </AuthLayout>
  );
};

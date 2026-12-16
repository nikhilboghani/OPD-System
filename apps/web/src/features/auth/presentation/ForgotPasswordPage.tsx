import { Link } from 'react-router-dom';

import { AuthLayout } from './AuthLayout';

export const ForgotPasswordPage = () => (
  <AuthLayout>
    <h1 className="text-center text-3xl font-bold tracking-tight">Forgot password?</h1>
    <p className="mt-3 text-center text-base leading-6 text-slate-600">
      Contact your Clinic Admin to reset your password. Admins can reset it to the default format
      based on your last name.
    </p>
    <Link
      className="mt-7 flex h-13 items-center justify-center rounded-xl bg-brand-700 font-semibold text-white hover:bg-brand-800"
      to="/login"
    >
      Back to sign in
    </Link>
  </AuthLayout>
);

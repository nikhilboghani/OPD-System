import { Link } from 'react-router-dom';

export const ForgotPasswordPage = () => (
  <main className="grid min-h-screen place-items-center bg-slate-50 px-4 py-8 text-slate-950">
    <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h1 className="text-base font-semibold sm:text-lg">Forgot Password</h1>
      <p className="mt-3 text-sm leading-6 text-slate-600">
        Contact your Clinic Admin to reset your password. Admins can reset it to the default format
        based on your last name.
      </p>
      <Link
        className="mt-5 inline-block rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white"
        to="/login"
      >
        Back to Login
      </Link>
    </section>
  </main>
);

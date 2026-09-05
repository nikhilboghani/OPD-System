import { UserRole } from '@proctology-opd/shared';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/features/auth/application/auth.store';
import {
  AppointmentIcon,
  ClinicIcon,
  CloseIcon,
  DashboardIcon,
  LockIcon,
  MenuIcon,
  PatientIcon,
  SettingsIcon,
  UsersIcon,
} from '@/shared/components/IconButton';
import { SyncStatusBanner } from '@/shared/components/SyncStatusBanner';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
    isActive ? 'bg-teal-700 text-white' : 'text-teal-50 hover:bg-teal-800 hover:text-white'
  }`;

const getPageTitle = (pathname: string) => {
  if (pathname.includes('/clinical-settings')) return 'Clinical Settings';
  if (pathname.includes('/appointments')) return 'Appointments';
  if (pathname.includes('/patients/')) return 'Patient Demographic';
  if (pathname.includes('/patients')) return 'Patients';
  if (pathname.includes('/visits/')) return 'Patient Charting';
  if (pathname.includes('/admin/clinics/')) return 'Clinic Details';
  if (pathname.includes('/admin/clinics')) return 'Clinics';
  if (pathname.includes('/admin/users') || pathname.includes('/app/users')) return 'Users';
  if (pathname.includes('/change-password')) return 'Change Password';
  return 'Dashboard';
};

const getBreadcrumbs = (pathname: string) => {
  if (pathname.includes('/clinical-settings')) return ['Dashboard', 'Clinical Settings'];
  if (pathname.includes('/appointments')) return ['Dashboard', 'Appointments'];
  if (pathname.includes('/patients/')) return ['Dashboard', 'Patients', 'Patient Demographic'];
  if (pathname.includes('/patients')) return ['Dashboard', 'Patients'];
  if (pathname.includes('/visits/')) return ['Dashboard', 'Patients', 'Patient Charting'];
  if (pathname.includes('/admin/clinics/')) return ['Dashboard', 'Clinics', 'Clinic Details'];
  if (pathname.includes('/admin/clinics')) return ['Dashboard', 'Clinics'];
  if (pathname.includes('/admin/users') || pathname.includes('/app/users')) return ['Dashboard', 'Users'];
  if (pathname.includes('/change-password')) return ['Dashboard', 'Change Password'];
  return ['Dashboard'];
};

export const AppShell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout } = useAuthStore();
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);

  const isSystemAdmin = currentUser?.role === UserRole.SUPER_ADMIN;
  const home = isSystemAdmin ? '/admin' : '/app';
  const passwordPath = isSystemAdmin ? '/admin/change-password' : '/app/change-password';
  const initial = currentUser?.firstName?.[0]?.toUpperCase() ?? 'A';
  const pageTitle = getPageTitle(location.pathname);
  const breadcrumbs = getBreadcrumbs(location.pathname);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const Navigation = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="space-y-1 px-3 py-4">
      <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-normal text-teal-100">Main Menu</p>
      <NavLink className={navClass} end to={home} onClick={onNavigate}>
        <DashboardIcon /> Dashboard
      </NavLink>
      {isSystemAdmin ? (
        <>
          <NavLink className={navClass} to="/admin/clinics" onClick={onNavigate}>
            <ClinicIcon /> Clinics
          </NavLink>
          <NavLink className={navClass} to="/admin/users" onClick={onNavigate}>
            <UsersIcon /> Users
          </NavLink>
        </>
      ) : null}
      {currentUser?.role !== UserRole.SUPER_ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/clinical-settings" onClick={onNavigate}>
            <SettingsIcon /> Clinical Settings
          </NavLink>
        </>
      ) : null}
      {currentUser?.role === UserRole.ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/users" onClick={onNavigate}>
            <UsersIcon /> Users
          </NavLink>
        </>
      ) : null}
      {currentUser?.role !== UserRole.SUPER_ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/patients" onClick={onNavigate}>
            <PatientIcon /> Patients
          </NavLink>
          <NavLink className={navClass} to="/app/appointments" onClick={onNavigate}>
            <AppointmentIcon /> Appointments
          </NavLink>
        </>
      ) : null}
      <NavLink className={navClass} to={passwordPath} onClick={onNavigate}>
        <LockIcon /> Password
      </NavLink>
    </nav>
  );

  return (
    <main className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-950">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#0B3B4A] bg-[#123F4D] text-white lg:block">
        <div className="flex h-16 items-center gap-3 border-b border-teal-800 px-5">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">OPD</div>
          <div>
            <p className="font-semibold">OPD System</p>
            <p className="text-xs text-teal-100">{isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}</p>
          </div>
        </div>
        <Navigation />
      </aside>

      {isMobileNavOpen ? (
        <div className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden">
          <aside className="h-full w-[min(20rem,86vw)] border-r border-[#0B3B4A] bg-[#123F4D] text-white shadow-xl">
            <div className="flex h-16 items-center justify-between gap-3 border-b border-[#0B3B4A] px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">OPD</div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">OPD System</p>
                  <p className="truncate text-xs text-teal-100">{isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}</p>
                </div>
              </div>
              <button
                aria-label="Close navigation"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-teal-600 text-white"
                onClick={() => setMobileNavOpen(false)}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>
            <Navigation onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="min-w-0 lg:pl-64">
        <header className="sticky top-0 z-10 h-16 border-b border-[#D9E7EA] bg-[#F4F9FB]/95 backdrop-blur">
          <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                aria-label="Open navigation"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-700 lg:hidden"
                onClick={() => setMobileNavOpen(true)}
                type="button"
              >
                <MenuIcon />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold text-slate-950">{pageTitle}</h1>
                <div className="hidden items-center gap-1 text-xs text-slate-500 sm:flex">
                  {breadcrumbs.map((item, index) => (
                    <span className={index === breadcrumbs.length - 1 ? 'font-semibold text-slate-700' : undefined} key={`${item}-${index}`}>
                      {index > 0 ? <span className="px-1 text-slate-300">/</span> : null}
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-teal-700 text-sm font-semibold text-white">
                {initial}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold">
                  {currentUser?.firstName} {currentUser?.lastName}
                </p>
                <p className="text-xs text-slate-500">{currentUser?.role}</p>
              </div>
              <button className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium" onClick={handleLogout} type="button">
                Logout
              </button>
            </div>
          </div>
        </header>
        <SyncStatusBanner />
        <section className="min-w-0 max-w-full px-4 py-4 sm:px-6 lg:px-8 lg:py-5">
          <Outlet />
        </section>
      </div>
    </main>
  );
};

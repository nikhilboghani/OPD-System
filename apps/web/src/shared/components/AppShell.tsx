import { UserRole } from '@proctology-opd/shared';
import { useState } from 'react';
import { FaArrowLeft } from 'react-icons/fa';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/features/auth/application/auth.store';
import {
  AppointmentIcon,
  ClinicIcon,
  CloseIcon,
  DashboardIcon,
  LockIcon,
  LogoutIcon,
  MenuIcon,
  PatientIcon,
  SettingsIcon,
  UsersIcon,
} from '@/shared/components/IconButton';
import { SyncStatusBanner } from '@/shared/components/SyncStatusBanner';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium ${
    isActive ? 'bg-teal-700 text-white' : 'text-teal-50 hover:bg-teal-800 hover:text-white'
  }`;

const bottomNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md border px-1 py-1 text-[11px] font-semibold transition ${
    isActive
      ? 'border-teal-700 bg-teal-700 text-white shadow-[0_8px_18px_-12px_rgba(15,23,42,0.55)]'
      : 'border-transparent bg-white text-slate-600 active:bg-slate-100'
  }`;

const getPageTitle = (pathname: string) => {
  if (pathname.includes('/clinical-settings')) return 'Clinical Settings';
  if (pathname.includes('/appointments')) return 'Appointments';
  if (pathname.includes('/patients/')) return 'Patient Record';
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
  if (pathname.includes('/admin/users') || pathname.includes('/app/users'))
    return ['Dashboard', 'Users'];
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
  const canGoBack =
    location.pathname.includes('/patients/') ||
    location.pathname.includes('/visits/') ||
    location.pathname.includes('/admin/clinics/');
  const bottomNavItems = isSystemAdmin
    ? [
        {
          label: 'Home',
          to: home,
          end: true,
          Icon: DashboardIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Clinics',
          to: '/admin/clinics',
          Icon: ClinicIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Users',
          to: '/admin/users',
          Icon: UsersIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Password',
          to: passwordPath,
          Icon: LockIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
      ]
    : [
        {
          label: 'Home',
          to: home,
          end: true,
          Icon: DashboardIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Patients',
          to: '/app/patients',
          Icon: PatientIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Visits',
          to: '/app/appointments',
          Icon: AppointmentIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
        {
          label: 'Settings',
          to: '/app/clinical-settings',
          Icon: SettingsIcon,
          inactiveIconClass: 'bg-teal-50 text-[#123F4D]',
        },
      ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const Navigation = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="space-y-1 px-3 py-4">
      <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-normal text-teal-100">
        Main Menu
      </p>
      <NavLink className={navClass} end to={home} onClick={onNavigate}>
        <DashboardIcon /> <span className="truncate">Dashboard</span>
      </NavLink>
      {isSystemAdmin ? (
        <>
          <NavLink className={navClass} to="/admin/clinics" onClick={onNavigate}>
            <ClinicIcon /> <span className="truncate">Clinics</span>
          </NavLink>
          <NavLink className={navClass} to="/admin/users" onClick={onNavigate}>
            <UsersIcon /> <span className="truncate">Users</span>
          </NavLink>
        </>
      ) : null}
      {currentUser?.role !== UserRole.SUPER_ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/clinical-settings" onClick={onNavigate}>
            <SettingsIcon /> <span className="truncate">Clinical Settings</span>
          </NavLink>
        </>
      ) : null}
      {currentUser?.role === UserRole.ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/users" onClick={onNavigate}>
            <UsersIcon /> <span className="truncate">Users</span>
          </NavLink>
        </>
      ) : null}
      {currentUser?.role !== UserRole.SUPER_ADMIN ? (
        <>
          <NavLink className={navClass} to="/app/patients" onClick={onNavigate}>
            <PatientIcon /> <span className="truncate">Patients</span>
          </NavLink>
          <NavLink className={navClass} to="/app/appointments" onClick={onNavigate}>
            <AppointmentIcon /> <span className="truncate">Appointments</span>
          </NavLink>
        </>
      ) : null}
      <NavLink className={navClass} to={passwordPath} onClick={onNavigate}>
        <LockIcon /> <span className="truncate">Password</span>
      </NavLink>
      <button
        className="flex min-w-0 items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium text-teal-50 hover:bg-teal-800 hover:text-white sm:hidden"
        onClick={() => void handleLogout()}
        type="button"
      >
        <LogoutIcon /> <span className="truncate">Logout</span>
      </button>
    </nav>
  );

  return (
    <main className="app-root min-h-screen overflow-x-hidden bg-slate-50 text-slate-950">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-[#0B3B4A] bg-[#123F4D] text-white lg:block">
        <div className="flex h-16 items-center gap-3 border-b border-teal-800 px-5">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">
            OPD
          </div>
          <div>
            <p className="font-semibold">OPD System</p>
            <p className="text-xs text-teal-100">
              {isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}
            </p>
          </div>
        </div>
        <Navigation />
      </aside>

      {isMobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="h-full w-[min(18rem,64vw)] min-w-56 overflow-y-auto border-r border-[#0B3B4A] bg-[#123F4D] pb-[env(safe-area-inset-bottom)] text-white shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-16 items-center justify-between gap-3 border-b border-[#0B3B4A] px-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-teal-700 text-sm font-bold text-white">
                  OPD
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">OPD System</p>
                  <p className="truncate text-xs text-teal-100">
                    {isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}
                  </p>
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
        <header className="sticky top-0 z-30 min-h-16 border-b border-[#D9E7EA] bg-white/95 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              {canGoBack ? (
                <button
                  aria-label="Go back"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-900 lg:hidden"
                  onClick={() => navigate(-1)}
                  type="button"
                >
                  <FaArrowLeft aria-hidden="true" />
                </button>
              ) : (
                <button
                  aria-label="Open navigation"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-slate-100 text-slate-900 lg:hidden"
                  onClick={() => setMobileNavOpen(true)}
                  type="button"
                >
                  <MenuIcon />
                </button>
              )}
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-slate-950 sm:text-lg">
                  {pageTitle}
                </h1>
                <p className="truncate text-xs font-medium text-slate-600 sm:hidden">
                  {isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}
                </p>
                <div className="hidden items-center gap-1 text-xs text-slate-500 sm:flex">
                  {breadcrumbs.map((item, index) => (
                    <span
                      className={
                        index === breadcrumbs.length - 1
                          ? 'font-semibold text-slate-700'
                          : undefined
                      }
                      key={`${item}-${index}`}
                    >
                      {index > 0 ? <span className="px-1 text-slate-300">/</span> : null}
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <button
                aria-label="Open profile menu"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-teal-100 bg-teal-700 text-sm font-semibold text-white shadow-sm ring-2 ring-teal-50 sm:h-9 sm:w-9 lg:pointer-events-none"
                onClick={() => setMobileNavOpen(true)}
                title="Open menu"
                type="button"
              >
                {initial}
              </button>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold">
                  {currentUser?.firstName} {currentUser?.lastName}
                </p>
                <p className="text-xs text-slate-500">{currentUser?.role}</p>
              </div>
              <button
                aria-label="Logout"
                className="hidden h-9 w-9 place-items-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm sm:grid"
                onClick={handleLogout}
                title="Logout"
                type="button"
              >
                <LogoutIcon />
              </button>
            </div>
          </div>
        </header>
        <SyncStatusBanner />
        <section className="min-w-0 max-w-full px-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:px-8 lg:py-5">
          <Outlet />
        </section>
      </div>

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-10px_30px_rgba(15,23,42,0.10)] backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex h-14 max-w-md items-center gap-1.5">
          {bottomNavItems.map(({ Icon, end, inactiveIconClass, label, to }) => (
            <NavLink className={bottomNavClass} end={end} key={to} to={to}>
              {({ isActive }) => (
                <>
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full text-sm leading-none ${
                      isActive ? 'bg-white/20 text-white' : inactiveIconClass
                    }`}
                  >
                    <Icon />
                  </span>
                  <span className="max-w-full truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </main>
  );
};

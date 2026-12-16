import { UserRole } from '@proctology-opd/shared';
import { BrandMark } from '@/shared/components/BrandMark';
import { RecordBackContext, useRecordBack } from './recordNavigation';
import { useState, useRef, useEffect } from 'react';
import { LuChevronsLeft, LuChevronsRight } from 'react-icons/lu';
import { FaArrowLeft } from 'react-icons/fa';
import { NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';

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

const sidebarKey = 'velora.sidebar.collapsed';

const bottomNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-[11px] font-semibold transition ${
    isActive
      ? 'border-brand-100 bg-brand-50 text-brand-800'
      : 'border-transparent bg-white text-slate-600 active:bg-slate-100'
  }`;

const getPageTitle = (pathname: string) => {
  if (pathname.includes('/clinical-settings')) return 'Clinical Settings';
  if (pathname.includes('/appointments')) return 'Appointments';
  if (pathname.endsWith('/billing')) return 'Billing';
  if (pathname.endsWith('/prescription')) return 'Prescription';
  if (pathname.includes('/patients/')) return 'Patient Record';
  if (pathname.includes('/patients')) return 'Patients';
  if (pathname.includes('/visits/')) return 'Patient Charting';
  if (pathname.includes('/admin/clinics/')) return 'Clinic Details';
  if (pathname.includes('/admin/clinics')) return 'Clinics';
  if (pathname.includes('/admin/users') || pathname.includes('/app/users')) return 'Users';
  if (pathname.includes('/change-password')) return 'Change Password';
  return 'Dashboard';
};

export const AppShell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isCharting = useMatch('/app/visits/:visitId');
  const { currentUser, logout } = useAuthStore();
  const [isMobileNavOpen, setMobileNavOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(sidebarKey) === 'true';
    } catch {
      return false;
    }
  });
  const [loggingOut, setLoggingOut] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  function toggleSidebar() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(sidebarKey, String(!collapsed));
    } catch {
      // Keep the in-memory preference when browser storage is unavailable.
    }
  }
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => setMobileNavOpen(false);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const trigger = menuButton.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    desktop.addEventListener('change', close);
    window.addEventListener('keydown', escape);
    return () => {
      document.body.style.overflow = overflow;
      desktop.removeEventListener('change', close);
      window.removeEventListener('keydown', escape);
      trigger?.focus({ preventScroll: true });
    };
  }, [isMobileNavOpen]);
  const isSystemAdmin = currentUser?.role === UserRole.SUPER_ADMIN;
  const home = isSystemAdmin ? '/admin' : '/app';
  const passwordPath = isSystemAdmin ? '/admin/change-password' : '/app/change-password';
  const initial = currentUser?.firstName?.[0]?.toUpperCase() ?? 'A';
  const pageTitle = getPageTitle(location.pathname);
  const canGoBack =
    location.pathname.includes('/patients/') ||
    location.pathname.includes('/visits/') ||
    location.pathname.includes('/admin/clinics/');
  const backHandler = useRef<(() => void) | null>(null);
  const billing = useMatch('/app/patients/:patientId/billing');
  const prescription = useMatch('/app/visits/:visitId/prescription');
  const goBack = useRecordBack(
    billing
      ? '/app/patients/' + billing.params.patientId
      : prescription && currentUser?.role !== UserRole.RECEPTIONIST
        ? '/app/visits/' + prescription.params.visitId
        : isSystemAdmin
          ? '/admin/clinics'
          : '/app/patients',
  );
  useEffect(() => {
    const onDeviceBack = (event: Event) => {
      const select = document.querySelector<HTMLButtonElement>(
        'button.search-select[aria-expanded="true"]',
      );
      const modal = document.querySelector<HTMLButtonElement>(
        '.clinic-modal button[aria-label="Close modal"]',
      );
      if (select) select.click();
      else if (isMobileNavOpen) setMobileNavOpen(false);
      else if (modal) modal.click();
      else if (canGoBack || window.history.state?.idx > 0) (backHandler.current ?? goBack)();
      else return;
      event.preventDefault();
    };
    window.addEventListener('velora:back', onDeviceBack);
    return () => window.removeEventListener('velora:back', onDeviceBack);
  }, [canGoBack, goBack, isMobileNavOpen]);

  const bottomNavItems = isSystemAdmin
    ? [
        {
          label: 'Home',
          to: home,
          end: true,
          Icon: DashboardIcon,
        },
        {
          label: 'Clinics',
          to: '/admin/clinics',
          Icon: ClinicIcon,
        },
        {
          label: 'Users',
          to: '/admin/users',
          Icon: UsersIcon,
        },
        {
          label: 'Password',
          to: passwordPath,
          Icon: LockIcon,
        },
      ]
    : [
        {
          label: 'Home',
          to: home,
          end: true,
          Icon: DashboardIcon,
        },
        {
          label: 'Patients',
          to: '/app/patients',
          Icon: PatientIcon,
        },
        {
          label: 'Visits',
          to: '/app/appointments',
          Icon: AppointmentIcon,
        },
        {
          label: 'Settings',
          to: '/app/clinical-settings',
          Icon: SettingsIcon,
        },
      ];

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  const fullName = [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ');
  const sections = [
    {
      heading: 'Workspace',
      items: [
        { to: home, label: 'Dashboard', Icon: DashboardIcon },
        ...(isSystemAdmin
          ? [
              { to: '/admin/clinics', label: 'Clinics', Icon: ClinicIcon },
              { to: '/admin/users', label: 'Users', Icon: UsersIcon },
            ]
          : [
              { to: '/app/patients', label: 'Patients', Icon: PatientIcon },
              { to: '/app/appointments', label: 'Appointments', Icon: AppointmentIcon },
            ]),
      ],
    },
    {
      heading: 'Management',
      items: [
        ...(!isSystemAdmin
          ? [{ to: '/app/clinical-settings', label: 'Clinical Settings', Icon: SettingsIcon }]
          : []),
        ...(currentUser?.role === UserRole.ADMIN
          ? [{ to: '/app/users', label: 'Users', Icon: UsersIcon }]
          : []),
        { to: passwordPath, label: 'Password', Icon: LockIcon },
      ],
    },
  ];
  function sidebarContents(compact: boolean, mobile = false) {
    return (
      <>
        <nav
          aria-label="Workspace navigation"
          className={
            'min-h-0 flex-1 overflow-y-auto overscroll-contain py-5 [@media(max-height:640px)]:py-1 ' +
            (compact ? 'px-3' : 'px-4')
          }
        >
          {sections.map(({ heading, items }, index) => (
            <div
              key={heading}
              className={
                index
                  ? 'mt-5 border-t border-slate-100 pt-5 [@media(max-height:640px)]:mt-2 [@media(max-height:640px)]:pt-2'
                  : ''
              }
            >
              <p
                className={
                  compact
                    ? 'sr-only'
                    : 'px-4 pb-2 text-[10px] font-bold uppercase tracking-[.16em] text-slate-500'
                }
              >
                {heading}
              </p>
              <div className="space-y-1">
                {items.map(({ to, label, Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === home}
                    title={compact ? label : undefined}
                    onClick={mobile ? () => setMobileNavOpen(false) : undefined}
                    className={({ isActive }) =>
                      'flex min-h-12 items-center rounded-xl text-sm font-semibold transition-colors [@media(max-height:640px)]:min-h-11 ' +
                      (compact ? 'justify-center ' : 'gap-3 px-4 ') +
                      (isActive
                        ? 'bg-linear-to-r from-brand-800 to-brand-700 text-white shadow-md shadow-brand-800/15'
                        : 'text-slate-600 hover:bg-brand-50 hover:text-brand-800')
                    }
                  >
                    <Icon />
                    <span className={compact ? 'sr-only' : 'truncate'}>{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <footer
          className={
            'shrink-0 border-t border-slate-200 bg-white ' + (compact ? 'px-2 py-4' : 'p-4')
          }
        >
          <div
            title={fullName}
            className={'mb-3 flex items-center gap-3 ' + (compact ? 'justify-center' : 'px-1')}
          >
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-100 text-sm font-bold text-brand-800"
            >
              {initial}
              {currentUser?.lastName?.[0]?.toUpperCase()}
            </span>
            <div className={compact ? 'sr-only' : 'min-w-0'}>
              <p className="truncate text-sm font-semibold">{fullName}</p>
              <p className="mt-0.5 truncate text-xs capitalize text-slate-500">
                {currentUser?.role.replaceAll('_', ' ').toLowerCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className={
              'flex min-h-11 w-full items-center justify-center rounded-xl border border-rose-200 bg-rose-50 font-semibold text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-100 disabled:opacity-60 ' +
              (compact ? 'flex-col gap-1 py-2 text-[11px]' : 'gap-2 text-sm')
            }
          >
            <LogoutIcon />
            {loggingOut ? 'Leaving…' : 'Log out'}
          </button>
        </footer>
      </>
    );
  }

  return (
    <main
      className={
        'app-root min-h-screen overflow-x-clip bg-slate-50 text-slate-950 ' +
        (collapsed ? '[--sidebar-width:5rem]' : '[--sidebar-width:15rem]')
      }
    >
      <aside
        id="workspace-sidebar"
        className="fixed inset-y-0 left-0 hidden w-[var(--sidebar-width)] flex-col border-r border-slate-200 bg-white lg:flex"
      >
        <div
          className={
            'flex min-h-16 shrink-0 items-center border-b border-slate-200 pt-[env(safe-area-inset-top)] ' +
            (collapsed ? 'justify-center' : 'px-5')
          }
        >
          {collapsed ? (
            <img alt="Velora" className="size-10" src="/icons/velora-mark.svg" />
          ) : (
            <BrandMark subtitle={isSystemAdmin ? 'System Administration' : 'Clinic workspace'} />
          )}
        </div>
        {sidebarContents(collapsed)}
      </aside>

      {isMobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 bg-slate-950/30 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="flex h-full w-[min(19rem,90vw)] flex-col border-r border-slate-200 bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-slate-950 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4">
              <div className="flex min-w-0 items-center gap-3">
                <BrandMark
                  subtitle={isSystemAdmin ? 'System Administration' : 'Clinic workspace'}
                />
              </div>
              <button
                autoFocus
                aria-label="Close navigation"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-600"
                onClick={() => setMobileNavOpen(false)}
                type="button"
              >
                <CloseIcon />
              </button>
            </div>
            {sidebarContents(false, true)}
          </aside>
        </div>
      ) : null}

      <div inert={isMobileNavOpen} className="min-w-0 lg:pl-[var(--sidebar-width)]">
        <header className="sticky top-0 z-30 min-h-14 sm:min-h-16 border-b border-slate-200 bg-white/95 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur">
          <div className="relative flex min-h-14 items-center justify-between gap-3 px-3 py-1 sm:min-h-16 sm:py-2 sm:px-6 lg:min-h-[calc(4rem-1px)] 2xl:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-controls="workspace-sidebar"
                aria-expanded={!collapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={toggleSidebar}
                className="group absolute top-1/2 left-0 hidden size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full focus-visible:outline-brand-700 lg:grid"
              >
                <span
                  aria-hidden="true"
                  className="grid size-8 place-items-center rounded-full border border-slate-200 bg-white text-lg text-brand-800 shadow-sm transition-colors group-hover:border-brand-700 group-hover:bg-brand-700 group-hover:text-white"
                >
                  {collapsed ? <LuChevronsRight /> : <LuChevronsLeft />}
                </span>
              </button>
              <button
                ref={menuButton}
                aria-label="Open navigation"
                aria-expanded={isMobileNavOpen}
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-900 lg:hidden"
                onClick={() => setMobileNavOpen(true)}
                type="button"
              >
                <MenuIcon />
              </button>
              {canGoBack ? (
                <button
                  aria-label="Go back"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-800 hover:bg-brand-100"
                  onClick={() => (backHandler.current ?? goBack)()}
                  type="button"
                >
                  <FaArrowLeft aria-hidden="true" />
                </button>
              ) : null}
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-slate-950 sm:text-xl tracking-tight">
                  {pageTitle}
                </h1>
              </div>
            </div>
          </div>
        </header>
        <SyncStatusBanner />
        <section className="app-content min-w-0 max-w-full px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-3 sm:pt-4 sm:px-6 lg:px-6 lg:py-5 2xl:px-9">
          <RecordBackContext.Provider value={backHandler}>
            <Outlet key={location.pathname} />
          </RecordBackContext.Provider>
        </section>
      </div>

      {!isCharting && (
        <nav
          inert={isMobileNavOpen}
          aria-label="Primary navigation"
          className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-10px_30px_rgba(15,23,42,0.10)] backdrop-blur lg:hidden"
        >
          <div className="mx-auto flex h-14 max-w-md items-center gap-1.5">
            {bottomNavItems.map(({ Icon, end, label, to }) => (
              <NavLink className={bottomNavClass} end={end} key={to} to={to}>
                <Icon />
                <span className="max-w-full truncate">{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </main>
  );
};

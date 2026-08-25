import { UserRole } from '@proctology-opd/shared';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { ClinicIcon, DashboardIcon, LockIcon, UsersIcon } from '@/shared/components/IconButton';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-4 py-3 text-sm font-medium ${
    isActive ? 'bg-teal-50 text-teal-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
  }`;

export const AppShell = () => {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();

  const isSystemAdmin = currentUser?.role === UserRole.SUPER_ADMIN;
  const home = isSystemAdmin ? '/admin' : '/app';
  const passwordPath = isSystemAdmin ? '/admin/change-password' : '/app/change-password';
  const initial = currentUser?.firstName?.[0]?.toUpperCase() ?? 'A';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-20 items-center gap-3 border-b border-slate-200 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-teal-700 font-bold text-white">OPD</div>
          <div>
            <p className="font-semibold">OPD System</p>
            <p className="text-xs text-slate-500">{isSystemAdmin ? 'System Administration' : 'Clinic Workspace'}</p>
          </div>
        </div>
        <nav className="space-y-1 px-4 py-6">
          <p className="px-4 pb-3 text-xs font-semibold uppercase tracking-normal text-slate-400">Main Menu</p>
          <NavLink className={navClass} end to={home}>
            <DashboardIcon /> Dashboard
          </NavLink>
          {isSystemAdmin ? (
            <>
              <NavLink className={navClass} to="/admin/clinics">
                <ClinicIcon /> Clinics
              </NavLink>
              <NavLink className={navClass} to="/admin/users">
                <UsersIcon /> Users
              </NavLink>
            </>
          ) : null}
          {currentUser?.role === UserRole.ADMIN ? (
            <NavLink className={navClass} to="/app/users">
              <UsersIcon /> Users
            </NavLink>
          ) : null}
          <NavLink className={navClass} to={passwordPath}>
            <LockIcon /> Password
          </NavLink>
        </nav>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 h-20 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
            <button className="rounded-md border border-slate-200 px-3 py-2 text-xl lg:hidden" type="button">
              Menu
            </button>
            <div className="hidden text-sm text-slate-500 lg:block">{isSystemAdmin ? 'System Admin' : 'Clinic User'}</div>
            <div className="flex items-center gap-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-teal-700 font-semibold text-white">
                {initial}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold">
                  {currentUser?.firstName} {currentUser?.lastName}
                </p>
                <p className="text-xs text-slate-500">{currentUser?.role}</p>
              </div>
              <button className="rounded-md border border-slate-200 px-3 py-2 text-sm font-medium" onClick={handleLogout} type="button">
                Logout
              </button>
            </div>
          </div>
        </header>
        <section className="px-4 py-8 sm:px-6 lg:px-8">
          <Outlet />
        </section>
      </div>
    </main>
  );
};

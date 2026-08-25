import { UserRole, type UserRole as UserRoleType } from '@proctology-opd/shared';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { Loader } from '@/shared/components/Loader';

import { useAuthStore } from '../application/auth.store';

type ProtectedRouteProps = {
  roles?: UserRoleType[];
};

export const ProtectedRoute = ({ roles }: ProtectedRouteProps) => {
  const location = useLocation();
  const { currentUser, isAuthenticated, isInitializing } = useAuthStore();

  if (isInitializing) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50">
        <Loader />
      </main>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (roles && !roles.includes(currentUser.role)) {
    const fallback = currentUser.role === UserRole.SUPER_ADMIN ? '/admin' : '/app';
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
};

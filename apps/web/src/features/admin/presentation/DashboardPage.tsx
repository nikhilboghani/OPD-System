import { UserRole } from '@proctology-opd/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useAuthStore } from '@/features/auth/application/auth.store';
import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { ColumnChart, DonutChart } from '@/shared/components/Charts';
import {
  ActiveIcon,
  AdminIcon,
  BranchIcon,
  ClinicIcon,
  DoctorIcon,
  UsersIcon,
} from '@/shared/components/IconButton';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import { adminApi, clinicUserApi, type Clinic } from '../infrastructure/admin.api';

type DashboardData = {
  clinics: Clinic[];
  users: CurrentUser[];
};

const emptyData: DashboardData = {
  clinics: [],
  users: [],
};

export const DashboardPage = () => {
  const user = useAuthStore((state) => state.currentUser);
  const [data, setData] = useState<DashboardData>(emptyData);
  const showError = useToastStore((state) => state.error);

  const loadDashboard = useCallback(async () => {
    try {
      if (user?.role === UserRole.SUPER_ADMIN) {
        const [clinicsResponse, usersResponse] = await Promise.all([
          adminApi.listClinics(),
          adminApi.listAllClinicUsers(),
        ]);
        setData({
          clinics: clinicsResponse.data.clinics,
          users: usersResponse.data.users,
        });
        return;
      }

      if (user?.role === UserRole.ADMIN) {
        const usersResponse = await clinicUserApi.list();
        setData({ clinics: [], users: usersResponse.data.users });
      }
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load dashboard data.'));
    }
  }, [showError, user?.role]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const summary = useMemo(
    () => ({
      clinics: data.clinics.length,
      activeClinics: data.clinics.filter((clinic) => clinic.isActive).length,
      branches: data.clinics.reduce((total, clinic) => total + (clinic.branchCount ?? 0), 0),
      users: data.users.length,
      activeUsers: data.users.filter((item) => item.isActive).length,
      admins: data.users.filter((item) => item.role === UserRole.ADMIN).length,
      doctors: data.users.filter((item) => item.role === UserRole.DOCTOR).length,
      receptionists: data.users.filter((item) => item.role === UserRole.RECEPTIONIST).length,
    }),
    [data],
  );

  const userRoleData = [
    { label: 'Clinic Admins', value: summary.admins, color: '#0f766e' },
    { label: 'Doctors', value: summary.doctors, color: '#2563eb' },
    { label: 'Receptionists', value: summary.receptionists, color: '#9333ea' },
  ];
  const statusData =
    user?.role === UserRole.SUPER_ADMIN
      ? [
          { label: 'Active Clinics', value: summary.activeClinics, color: '#059669' },
          {
            label: 'Inactive Clinics',
            value: summary.clinics - summary.activeClinics,
            color: '#f59e0b',
          },
        ]
      : [
          { label: 'Active Users', value: summary.activeUsers, color: '#059669' },
          { label: 'Inactive Users', value: summary.users - summary.activeUsers, color: '#f59e0b' },
        ];
  const clinicVolumeData = data.clinics.slice(0, 6).map((clinic) => ({
    label: clinic.name,
    value: (clinic.branchCount ?? 0) + (clinic.userCount ?? 0),
    color: '#0f766e',
  }));
  const summaryCards =
    user?.role === UserRole.SUPER_ADMIN
      ? [
          {
            label: 'Total Clinics',
            value: summary.clinics,
            helper: 'All registered clinics',
            Icon: ClinicIcon,
            iconClass: 'bg-teal-50 text-teal-700',
          },
          {
            label: 'Active Clinics',
            value: summary.activeClinics,
            helper: 'Currently active clinics',
            Icon: ActiveIcon,
            iconClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Total Branches',
            value: summary.branches,
            helper: 'Across all clinics',
            Icon: BranchIcon,
            iconClass: 'bg-blue-50 text-blue-700',
          },
          {
            label: 'Total Users',
            value: summary.users,
            helper: 'Clinic users',
            Icon: UsersIcon,
            iconClass: 'bg-violet-50 text-violet-700',
          },
        ]
      : [
          {
            label: 'Total Users',
            value: summary.users,
            helper: 'Clinic accounts',
            Icon: UsersIcon,
            iconClass: 'bg-violet-50 text-violet-700',
          },
          {
            label: 'Clinic Admins',
            value: summary.admins,
            helper: 'Can manage users',
            Icon: AdminIcon,
            iconClass: 'bg-teal-50 text-teal-700',
          },
          {
            label: 'Doctors',
            value: summary.doctors,
            helper: 'Clinical users',
            Icon: DoctorIcon,
            iconClass: 'bg-blue-50 text-blue-700',
          },
          {
            label: 'Active Users',
            value: summary.activeUsers,
            helper: 'Can sign in',
            Icon: ActiveIcon,
            iconClass: 'bg-emerald-50 text-emerald-700',
          },
        ];

  return (
    <section>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-normal text-teal-700">Workspace</p>
        <p className="mt-1 text-sm text-slate-500">
          Signed in as {user?.firstName} {user?.lastName} ({user?.role})
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map(({ Icon, helper, iconClass, label, value }) => (
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" key={label}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-500">{label}</p>
                <p className="mt-2 text-xl font-semibold">{value}</p>
              </div>
              <div
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${iconClass}`}
              >
                <Icon />
              </div>
            </div>
            <p className="text-sm text-slate-500">{helper}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold">Users by Role</h2>
          <div className="mt-4">
            <DonutChart data={userRoleData} totalLabel="users" />
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold">
            {user?.role === UserRole.SUPER_ADMIN ? 'Clinic Status' : 'User Status'}
          </h2>
          <div className="mt-4">
            <DonutChart
              data={statusData}
              totalLabel={user?.role === UserRole.SUPER_ADMIN ? 'clinics' : 'users'}
            />
          </div>
        </section>
      </div>

      {user?.role === UserRole.SUPER_ADMIN ? (
        <section className="mt-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Clinic Volume</h2>
            </div>
          </div>
          <div className="mt-4">
            <ColumnChart
              data={
                clinicVolumeData.length > 0
                  ? clinicVolumeData
                  : [{ label: 'No Data', value: 0, color: '#94a3b8' }]
              }
            />
          </div>
        </section>
      ) : null}
    </section>
  );
};

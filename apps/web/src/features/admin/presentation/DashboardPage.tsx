import { UserRole } from '@proctology-opd/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FaCalendarCheck, FaRedo, FaUserInjured } from 'react-icons/fa';

import { useAuthStore } from '@/features/auth/application/auth.store';
import type { CurrentUser } from '@/features/auth/domain/auth.types';
import {
  appointmentsApi,
  patientsApi,
  type Appointment,
  type AppointmentOptions,
  type Patient,
} from '@/features/clinical/infrastructure/clinical.api';
import { ColumnChart, DonutChart } from '@/shared/components/Charts';
import {
  ActiveIcon,
  AdminIcon,
  BranchIcon,
  ClinicIcon,
  DoctorIcon,
  UsersIcon,
} from '@/shared/components/IconButton';
import { Loader } from '@/shared/components/Loader';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import { adminApi, clinicUserApi, type Clinic } from '../infrastructure/admin.api';

type DashboardData = {
  appointments: Appointment[];
  clinics: Clinic[];
  options: AppointmentOptions;
  patients: Patient[];
  users: CurrentUser[];
};

const emptyData: DashboardData = {
  appointments: [],
  clinics: [],
  options: {
    branches: [],
    doctors: [],
    patients: [],
  },
  patients: [],
  users: [],
};

const dateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const timeLabel = (value: string) =>
  new Date(`2026-01-01T${value}:00`).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();

export const DashboardPage = () => {
  const user = useAuthStore((state) => state.currentUser);
  const [data, setData] = useState<DashboardData>(emptyData);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date>();
  const showError = useToastStore((state) => state.error);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);

    try {
      if (user?.role === UserRole.SUPER_ADMIN) {
        const [clinicsResponse, usersResponse] = await Promise.all([
          adminApi.listClinics(),
          adminApi.listAllClinicUsers(),
        ]);
        setData({
          appointments: [],
          clinics: clinicsResponse.data.clinics,
          options: emptyData.options,
          patients: [],
          users: usersResponse.data.users,
        });
        setLastUpdatedAt(new Date());
        return;
      }

      const today = dateKey();
      const usersRequest =
        user?.role === UserRole.ADMIN
          ? clinicUserApi.list()
          : Promise.resolve({ data: { users: [] } });
      const [patientsResponse, appointmentsResponse, optionsResponse, usersResponse] =
        await Promise.all([
          patientsApi.list(''),
          appointmentsApi.list({ date: today }),
          appointmentsApi.options(),
          usersRequest,
        ]);

      setData({
        appointments: appointmentsResponse.data.appointments,
        clinics: [],
        options: optionsResponse.data,
        patients: patientsResponse.data.patients,
        users: usersResponse.data.users,
      });
      setLastUpdatedAt(new Date());
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load dashboard data.'));
    } finally {
      setIsLoading(false);
    }
  }, [showError, user?.role]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const interval = window.setInterval(() => void loadDashboard(), 60000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadDashboard();
      }
    };

    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadDashboard]);

  const summary = useMemo(
    () => ({
      appointments: data.appointments.length,
      cancelledAppointments: data.appointments.filter((item) => item.status === 'CANCELLED').length,
      clinics: data.clinics.length,
      activeClinics: data.clinics.filter((clinic) => clinic.isActive).length,
      branches:
        user?.role === UserRole.SUPER_ADMIN
          ? data.clinics.reduce((total, clinic) => total + (clinic.branchCount ?? 0), 0)
          : data.options.branches.length,
      completedAppointments: data.appointments.filter((item) => item.status === 'COMPLETED').length,
      doctors:
        user?.role === UserRole.SUPER_ADMIN
          ? data.users.filter((item) => item.role === UserRole.DOCTOR).length
          : data.options.doctors.length,
      patients: data.patients.length,
      scheduledAppointments: data.appointments.filter((item) => item.status === 'SCHEDULED').length,
      users: data.users.length,
      activeUsers: data.users.filter((item) => item.isActive).length,
      admins: data.users.filter((item) => item.role === UserRole.ADMIN).length,
      receptionists: data.users.filter((item) => item.role === UserRole.RECEPTIONIST).length,
    }),
    [data, user?.role],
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
            label: 'Patients',
            value: summary.patients,
            helper: 'Total patient records',
            Icon: FaUserInjured,
            iconClass: 'bg-teal-50 text-teal-700',
          },
          {
            label: 'Today',
            value: summary.appointments,
            helper: 'Appointments booked today',
            Icon: FaCalendarCheck,
            iconClass: 'bg-blue-50 text-blue-700',
          },
          {
            label: 'Waiting',
            value: summary.scheduledAppointments,
            helper: 'Scheduled appointments',
            Icon: ActiveIcon,
            iconClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Doctors',
            value: summary.doctors,
            helper: 'Available in appointment options',
            Icon: DoctorIcon,
            iconClass: 'bg-violet-50 text-violet-700',
          },
        ];
  const appointmentStatusData = [
    { label: 'Scheduled', value: summary.scheduledAppointments, color: '#0284c7' },
    { label: 'Completed', value: summary.completedAppointments, color: '#059669' },
    { label: 'Cancelled', value: summary.cancelledAppointments, color: '#f59e0b' },
  ];
  const doctorScheduleData = data.options.doctors.slice(0, 6).map((doctor) => ({
    label: doctor.name,
    value: data.appointments.filter((appointment) => appointment.doctorId === doctor.id).length,
    color: '#0f766e',
  }));
  const patientById = new Map(data.options.patients.map((patient) => [patient.id, patient]));
  const doctorById = new Map(data.options.doctors.map((doctor) => [doctor.id, doctor.name]));
  const recentPatients = [...data.patients]
    .sort((first, second) => Date.parse(second.createdAt ?? '') - Date.parse(first.createdAt ?? ''))
    .slice(0, 5);
  const todaySchedule = [...data.appointments]
    .sort((first, second) => first.appointmentTime.localeCompare(second.appointmentTime))
    .slice(0, 6);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium text-slate-600">
          {user?.firstName} {user?.lastName} · {user?.role}
          {lastUpdatedAt ? (
            <span className="ml-2 text-xs font-normal text-slate-400">
              Updated {lastUpdatedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </span>
          ) : null}
        </p>
        <button
          aria-label="Refresh dashboard"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm"
          onClick={() => void loadDashboard()}
          title="Refresh dashboard"
          type="button"
        >
          {isLoading ? <Loader className="size-4" /> : <FaRedo aria-hidden="true" />}
        </button>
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

      {user?.role === UserRole.SUPER_ADMIN ? (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Users by Role</h2>
              <div className="mt-4">
                <DonutChart data={userRoleData} totalLabel="users" />
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Clinic Status</h2>
              <div className="mt-4">
                <DonutChart data={statusData} totalLabel="clinics" />
              </div>
            </section>
          </div>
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
        </>
      ) : (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Today&apos;s Schedule</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {todaySchedule.map((appointment) => {
                  const patient = patientById.get(appointment.patientId);

                  return (
                    <div className="flex items-center justify-between gap-3 py-3" key={appointment.id}>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {patient?.name ?? appointment.patientId}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {timeLabel(appointment.appointmentTime)} ·{' '}
                          {doctorById.get(appointment.doctorId) ?? 'Doctor'}
                        </p>
                      </div>
                      <StatusBadge
                        tone={
                          appointment.status === 'COMPLETED'
                            ? 'success'
                            : appointment.status === 'CANCELLED'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {appointment.status}
                      </StatusBadge>
                    </div>
                  );
                })}
                {!todaySchedule.length ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No appointments booked for today.
                  </p>
                ) : null}
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Appointment Status</h2>
              <div className="mt-4">
                <DonutChart data={appointmentStatusData} totalLabel="today" />
              </div>
            </section>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Doctor Load Today</h2>
              <div className="mt-4">
                <ColumnChart
                  data={
                    doctorScheduleData.length > 0
                      ? doctorScheduleData
                      : [{ label: 'No Data', value: 0, color: '#94a3b8' }]
                  }
                />
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-base font-semibold">Recent Patients</h2>
              <div className="mt-3 divide-y divide-slate-100">
                {recentPatients.map((patient) => (
                  <div className="flex items-center justify-between gap-3 py-3" key={patient.id}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {patientName(patient)}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {patient.patientNumber} · {patient.mobile}
                      </p>
                    </div>
                    <StatusBadge tone={patient.isActive ? 'success' : 'warning'}>
                      {patient.isActive ? 'Active' : 'Inactive'}
                    </StatusBadge>
                  </div>
                ))}
                {!recentPatients.length ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No patient records found.
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        </>
      )}
    </section>
  );
};

import { UserRole } from '@proctology-opd/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiCalendar,
  FiRefreshCw,
  FiUsers,
  FiArrowUpRight,
  FiClock,
  FiActivity,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';

import { useAuthStore } from '@/features/auth/application/auth.store';
import type { CurrentUser } from '@/features/auth/domain/auth.types';
import {
  appointmentsApi,
  patientsApi,
  type Appointment,
  type AppointmentOptions,
  type Patient,
} from '@/features/clinical/infrastructure/clinical.api';
import { BarChart, DonutChart } from '@/shared/components/Charts';
import {
  ActiveIcon,
  BranchIcon,
  ClinicIcon,
  DoctorIcon,
  UsersIcon,
  ViewIcon,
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
    { label: 'Clinic Admins', value: summary.admins, color: 'var(--color-brand-700)' },
    { label: 'Doctors', value: summary.doctors, color: '#4762c4' },
    { label: 'Receptionists', value: summary.receptionists, color: '#d87730' },
  ];
  const statusData =
    user?.role === UserRole.SUPER_ADMIN
      ? [
          {
            label: 'Active Clinics',
            value: summary.activeClinics,
            color: 'var(--color-emerald-500)',
          },
          {
            label: 'Inactive Clinics',
            value: summary.clinics - summary.activeClinics,
            color: 'var(--color-amber-500)',
          },
        ]
      : [
          { label: 'Active Users', value: summary.activeUsers, color: 'var(--color-emerald-500)' },
          {
            label: 'Inactive Users',
            value: summary.users - summary.activeUsers,
            color: 'var(--color-amber-500)',
          },
        ];
  const clinicVolumeData = data.clinics.slice(0, 6).map((clinic) => ({
    label: clinic.name,
    value: (clinic.branchCount ?? 0) + (clinic.userCount ?? 0),
    color: 'var(--color-brand-700)',
  }));
  const summaryCards =
    user?.role === UserRole.SUPER_ADMIN
      ? [
          {
            label: 'Total Clinics',
            value: summary.clinics,
            Icon: ClinicIcon,
            iconClass: 'bg-brand-50 text-brand-700',
          },
          {
            label: 'Active Clinics',
            value: summary.activeClinics,
            Icon: ActiveIcon,
            iconClass: 'bg-emerald-50 text-emerald-700',
          },
          {
            label: 'Total Branches',
            value: summary.branches,
            Icon: BranchIcon,
            iconClass: 'bg-[#f1effc] text-[#6653a4]',
          },
          {
            label: 'Total Users',
            value: summary.users,
            Icon: UsersIcon,
            iconClass: 'bg-[#e3f6f3] text-[#16766d]',
          },
        ]
      : [
          {
            label: 'Patients',
            value: summary.patients,
            Icon: FiUsers,
            iconClass: 'bg-[#fff2e4] text-[#a04c1b]',
          },
          {
            label: 'Appointments',
            value: summary.appointments,
            Icon: FiCalendar,
            iconClass: 'bg-[#f1effc] text-[#6653a4]',
          },
          {
            label: 'Scheduled',
            value: summary.scheduledAppointments,
            Icon: FiClock,
            iconClass: 'bg-brand-50 text-brand-700',
          },
          {
            label: 'Doctors',
            value: summary.doctors,
            Icon: DoctorIcon,
            iconClass: 'bg-[#e3f6f3] text-[#16766d]',
          },
        ];
  const appointmentStatusData = [
    { label: 'Scheduled', value: summary.scheduledAppointments, color: '#4762c4' },
    { label: 'Completed', value: summary.completedAppointments, color: 'var(--color-emerald-500)' },
    { label: 'Cancelled', value: summary.cancelledAppointments, color: 'var(--color-amber-500)' },
  ];
  const doctorScheduleData = data.options.doctors.slice(0, 6).map((doctor) => ({
    label: doctor.name,
    value: data.appointments.filter((appointment) => appointment.doctorId === doctor.id).length,
    color: 'var(--color-brand-700)',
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
      <div className="relative isolate flex items-center justify-between gap-3 overflow-hidden rounded-2xl dashboard-banner px-4 py-5 text-white shadow-sm sm:px-6 sm:py-6">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-2/3 text-brand-thread"
          viewBox="0 0 700 120"
          preserveAspectRatio="none"
          fill="none"
          stroke="currentColor"
        >
          {Array.from({ length: 24 }, (_, i) => (
            <path
              key={i}
              d={[
                'M0',
                140 + i * 4,
                'C180',
                130 - i * 6,
                210,
                -90 + i * 6,
                370,
                50 + i * 4,
                'S610',
                175 - i * 10,
                730,
                10 + i * 6,
              ].join(' ')}
              strokeWidth=".8"
            />
          ))}
        </svg>
        <div className="min-w-0">
          <h2 className="truncate text-xl font-semibold tracking-tight sm:text-3xl">
            Welcome back, {user?.firstName}
          </h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-brand-50 sm:text-sm">
            <FiCalendar aria-hidden="true" />{' '}
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
            {lastUpdatedAt && (
              <span className="ml-1 hidden border-l border-white/30 pl-3 xl:block">
                Updated{' '}
                {lastUpdatedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            className="hidden items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-brand-900 hover:bg-brand-50 sm:flex"
            to={user?.role === UserRole.SUPER_ADMIN ? '/admin/clinics' : '/app/appointments'}
          >
            {user?.role === UserRole.SUPER_ADMIN ? (
              <>
                Manage clinics <FiArrowUpRight />
              </>
            ) : (
              <>
                <ViewIcon /> View appointments
              </>
            )}
          </Link>
          <button
            aria-label="Refresh dashboard"
            className="grid size-11 place-items-center rounded-xl border border-white/40 bg-brand-950/20 text-white hover:bg-brand-950/40"
            onClick={() => void loadDashboard()}
            title="Refresh dashboard"
            type="button"
          >
            {isLoading ? <Loader className="size-4" /> : <FiRefreshCw aria-hidden="true" />}
          </button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4 sm:gap-3 xl:gap-4">
        {summaryCards.map(({ Icon, iconClass, label, value }) => (
          <div
            className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm xl:gap-4 xl:p-5"
            key={label}
          >
            <span
              className={
                'grid size-8 shrink-0 place-items-center rounded-xl max-[360px]:hidden text-lg xl:size-12 xl:text-2xl ' +
                iconClass
              }
            >
              <Icon />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-600 xl:text-sm">{label}</p>
              <p className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl xl:text-3xl">
                {value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {user?.role === UserRole.SUPER_ADMIN ? (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
              <h2 className="text-base font-bold sm:text-lg">Users by role</h2>
              <div className="mt-4">
                <DonutChart data={userRoleData} totalLabel="users" />
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
              <h2 className="text-base font-bold sm:text-lg">Clinic status</h2>
              <div className="mt-4">
                <DonutChart data={statusData} totalLabel="clinics" />
              </div>
            </section>
          </div>
          <section className="mt-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold sm:text-lg">Branches and users by clinic</h2>
              </div>
            </div>
            <div className="mt-4">
              {clinicVolumeData.length ? (
                <BarChart data={clinicVolumeData} />
              ) : (
                <p className="text-sm text-slate-500">No clinics registered yet.</p>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <div className="grid min-w-0 gap-4">
              <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold sm:text-lg">Today&apos;s schedule</h2>
                  <Link
                    className="flex items-center gap-1 py-1 text-sm font-semibold text-brand-700 hover:underline"
                    to="/app/appointments"
                  >
                    <ViewIcon /> View all
                  </Link>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {todaySchedule.map((appointment) => {
                    const patient = patientById.get(appointment.patientId);

                    return (
                      <div className="flex items-center gap-2 py-3 sm:gap-4" key={appointment.id}>
                        <time className="hidden w-20 shrink-0 border-r-2 border-brand-300 py-2 text-sm font-semibold tabular-nums sm:block">
                          {timeLabel(appointment.appointmentTime)}
                        </time>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {patient?.name ?? appointment.patientId}
                          </p>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            <span className="sm:hidden">
                              {timeLabel(appointment.appointmentTime)} &middot;{' '}
                            </span>
                            {doctorById.get(appointment.doctorId) ?? 'Doctor'}
                          </p>
                        </div>
                        <StatusBadge
                          tone={
                            appointment.status === 'COMPLETED'
                              ? 'success'
                              : appointment.status === 'CANCELLED'
                                ? 'warning'
                                : appointment.status === 'SCHEDULED'
                                  ? 'info'
                                  : 'neutral'
                          }
                        >
                          {appointment.status.charAt(0) + appointment.status.slice(1).toLowerCase()}
                        </StatusBadge>
                      </div>
                    );
                  })}
                  {!todaySchedule.length ? (
                    <p className="grid min-h-36 place-content-center gap-2 rounded-xl bg-slate-50 text-center text-sm text-slate-500">
                      <FiCalendar className="mx-auto size-6 text-brand-700" aria-hidden="true" />
                      No appointments booked for today.
                    </p>
                  ) : null}
                </div>
              </section>
              <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold sm:text-lg">Recent patients</h2>
                  <Link
                    className="flex items-center gap-1 py-1 text-sm font-semibold text-brand-700 hover:underline"
                    to="/app/patients"
                  >
                    <ViewIcon /> View all
                  </Link>
                </div>
                <div className="mt-3 divide-y divide-slate-100">
                  {recentPatients.map((patient) => (
                    <Link
                      to={'/app/patients/' + patient.id}
                      className="flex items-center gap-3 py-3 hover:text-brand-700"
                      key={patient.id}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-800">
                        {patient.firstName.charAt(0)}
                        {patient.lastName?.charAt(0)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {patientName(patient)}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {patient.patientNumber} · {patient.mobile}
                        </p>
                      </div>
                      <div className="ml-auto shrink-0">
                        <StatusBadge tone={patient.isActive ? 'success' : 'warning'}>
                          {patient.isActive ? 'Active' : 'Inactive'}
                        </StatusBadge>
                      </div>
                      <span className="shrink-0 text-slate-600">
                        <ViewIcon />
                      </span>
                    </Link>
                  ))}
                  {!recentPatients.length ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No patient records found.
                    </p>
                  ) : null}
                </div>
              </section>
            </div>
            <div className="grid min-w-0 gap-4">
              <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
                <h2 className="text-base font-bold sm:text-lg">Visit status</h2>
                <div className="mt-4">
                  <DonutChart data={appointmentStatusData} totalLabel="today" />
                </div>
              </section>
              <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm xl:p-5">
                <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg">
                  <FiActivity className="text-brand-700" /> Appointments by doctor
                </h2>
                <div className="mt-4">
                  {doctorScheduleData.length ? (
                    <BarChart data={doctorScheduleData} />
                  ) : (
                    <p className="text-sm text-slate-500">No doctors available for scheduling.</p>
                  )}
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

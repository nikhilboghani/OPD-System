import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { FaCalendarAlt, FaChevronLeft, FaChevronRight, FaClock } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import {
  AddIcon,
  ClinicalIcon,
  DeleteIcon,
  EditIcon,
  IconButton,
  ViewIcon,
} from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Loader, PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import {
  appointmentsApi,
  visitsApi,
  type Appointment,
  type AppointmentOptions,
  type Visit,
} from '../infrastructure/clinical.api';

const today = () => new Date().toISOString().slice(0, 10);
const pageSize = 8;
const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const timeSlots = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
  '18:00',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
];

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const parseDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);

  return new Date(year ?? new Date().getFullYear(), (month ?? 1) - 1, day ?? 1);
};

const monthStart = (value: string) => {
  const date = parseDate(value);

  return new Date(date.getFullYear(), date.getMonth(), 1);
};

const addMonths = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth() + amount, 1);

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(date.getDate() + amount);
  return next;
};

const startOfWeek = (date: Date) => {
  const start = new Date(date);
  const mondayOffset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - mondayOffset);
  return start;
};

const weekDates = (selectedDate: string) =>
  Array.from({ length: 7 }, (_, index) => addDays(startOfWeek(parseDate(selectedDate)), index));

const monthLabel = (date: Date) =>
  date.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

const calendarDays = (month: Date) => {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return day;
  });
};

const timeLabel = (value: string) =>
  new Date(`2026-01-01T${value}:00`).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const dayLabel = (date: Date) =>
  date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
  });

const emptyForm = {
  patientId: '',
  branchId: '',
  doctorId: '',
  appointmentDate: today(),
  appointmentTime: '',
  reason: '',
  notes: '',
};

const appointmentSchema = z.object({
  patientId: z.string().min(1, 'Patient is required'),
  branchId: z.string().min(1, 'Branch is required'),
  doctorId: z.string().min(1, 'Doctor is required'),
  appointmentDate: z.string().min(1, 'Date is required'),
  appointmentTime: z.string().min(1, 'Time is required'),
});

const CalendarPicker = ({
  month,
  selectedDate,
  onMonthChange,
  onSelectDate,
}: {
  month: Date;
  selectedDate: string;
  onMonthChange: (month: Date) => void;
  onSelectDate: (date: string) => void;
}) => {
  const selected = parseDate(selectedDate);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          aria-label="Previous month"
          className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
          onClick={() => onMonthChange(addMonths(month, -1))}
          type="button"
        >
          <FaChevronLeft aria-hidden="true" />
        </button>
        <div className="min-w-0 text-center">
          <p className="text-sm font-semibold text-slate-950">{monthLabel(month)}</p>
          <p className="text-xs font-medium text-teal-700">
            {selected.toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })}
          </p>
        </div>
        <button
          aria-label="Next month"
          className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
          onClick={() => onMonthChange(addMonths(month, 1))}
          type="button"
        >
          <FaChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500">
        {weekDays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {calendarDays(month).map((day) => {
          const key = dateKey(day);
          const isCurrentMonth = day.getMonth() === month.getMonth();
          const isSelected = key === selectedDate;
          const isToday = key === today();

          return (
            <button
              className={`grid h-9 place-items-center rounded-md text-xs font-semibold transition ${
                isSelected
                  ? 'bg-teal-700 text-white shadow-sm'
                  : isCurrentMonth
                    ? 'bg-slate-50 text-slate-800 hover:bg-teal-50'
                    : 'bg-white text-slate-300'
              } ${isToday && !isSelected ? 'ring-1 ring-teal-600' : ''}`}
              key={key}
              onClick={() => onSelectDate(key)}
              type="button"
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const AppointmentDiary = ({
  appointments,
  doctorById,
  patientById,
  selectedDate,
  onBookSlot,
  onOpenAppointment,
}: {
  appointments: Appointment[];
  doctorById: Map<string, string>;
  patientById: Map<string, { id: string; patientNumber: string; name: string; mobile: string }>;
  selectedDate: string;
  onBookSlot: (date: string, time: string) => void;
  onOpenAppointment: (appointment: Appointment) => void;
}) => {
  const days = weekDates(selectedDate);
  const appointmentsBySlot = new Map(
    appointments.map((appointment) => [
      `${appointment.appointmentDate.slice(0, 10)}-${appointment.appointmentTime}`,
      appointment,
    ]),
  );

  const renderSlot = (date: string, time: string) => {
    const appointment = appointmentsBySlot.get(`${date}-${time}`);
    const patient = appointment ? patientById.get(appointment.patientId) : undefined;

    if (!appointment) {
      return (
        <button
          className="flex h-full min-h-14 w-full items-center justify-center rounded-md border border-dashed border-slate-200 bg-white text-[11px] font-semibold text-slate-400 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
          onClick={() => onBookSlot(date, time)}
          type="button"
        >
          Book
        </button>
      );
    }

    return (
      <button
        className="h-full min-h-14 w-full rounded-md border border-teal-100 bg-teal-50 px-2 py-1.5 text-left shadow-sm"
        onClick={() => onOpenAppointment(appointment)}
        type="button"
      >
        <p className="truncate text-xs font-semibold text-slate-950">
          {patient?.name ?? appointment.patientId}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-teal-800">
          {doctorById.get(appointment.doctorId) ?? 'Doctor'}
        </p>
        <p className="mt-1 text-[10px] font-semibold text-slate-500">{appointment.status}</p>
      </button>
    );
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-3 py-3">
        <p className="text-sm font-semibold text-slate-950">Appointment Diary</p>
        <p className="text-xs text-slate-500">Tap an empty slot to book directly</p>
      </div>

      <div className="sm:hidden">
        <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
          {parseDate(selectedDate).toLocaleDateString('en-IN', {
            weekday: 'long',
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}
        </div>
        <div className="grid gap-2 p-3">
          {timeSlots.map((slot) => (
            <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2" key={slot}>
              <div className="flex items-start gap-1 pt-2 text-xs font-semibold text-slate-500">
                <FaClock className="mt-0.5 h-3 w-3" aria-hidden="true" />
                {timeLabel(slot)}
              </div>
              {renderSlot(selectedDate, slot)}
            </div>
          ))}
        </div>
      </div>

      <div className="hidden overflow-x-auto sm:block">
        <div className="grid min-w-[56rem] grid-cols-[4.5rem_repeat(7,minmax(7rem,1fr))] border-b border-slate-100 bg-slate-50">
          <div className="px-2 py-2 text-[11px] font-semibold text-slate-500">Time</div>
          {days.map((day) => {
            const key = dateKey(day);
            const isSelected = key === selectedDate;
            const isToday = key === today();

            return (
              <button
                className={`px-2 py-2 text-center text-xs font-semibold ${
                  isSelected
                    ? 'bg-teal-700 text-white'
                    : isToday
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-700'
                }`}
                key={key}
                onClick={() => onBookSlot(key, '')}
                type="button"
              >
                {dayLabel(day)}
              </button>
            );
          })}
        </div>
        <div className="grid min-w-[56rem] grid-cols-[4.5rem_repeat(7,minmax(7rem,1fr))]">
          {timeSlots.map((slot) => (
            <div className="contents" key={slot}>
              <div className="border-b border-r border-slate-100 bg-slate-50 px-2 py-3 text-xs font-semibold text-slate-500">
                {timeLabel(slot)}
              </div>
              {days.map((day) => {
                const key = dateKey(day);

                return (
                  <div
                    className="min-h-16 border-b border-r border-slate-100 p-1.5"
                    key={`${key}-${slot}`}
                  >
                    {renderSlot(key, slot)}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AppointmentsPage = () => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [diaryAppointments, setDiaryAppointments] = useState<Appointment[]>([]);
  const [options, setOptions] = useState<AppointmentOptions>({
    branches: [],
    doctors: [],
    patients: [],
  });
  const [filters, setFilters] = useState({ date: today(), branchId: '', doctorId: '', status: '' });
  const [formCalendarMonth, setFormCalendarMonth] = useState(() => monthStart(today()));
  const [form, setForm] = useState(emptyForm);
  const [modal, setModal] = useState<'ADD' | 'EDIT' | 'CANCEL' | 'VISIT'>();
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment>();
  const [visitType, setVisitType] = useState<Visit['visitType']>('NEW_CONSULTATION');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const patientById = useMemo(
    () => new Map(options.patients.map((patient) => [patient.id, patient])),
    [options.patients],
  );
  const branchById = useMemo(
    () => new Map(options.branches.map((branch) => [branch.id, branch.name])),
    [options.branches],
  );
  const doctorById = useMemo(
    () => new Map(options.doctors.map((doctor) => [doctor.id, doctor.name])),
    [options.doctors],
  );

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const week = weekDates(filters.date).map(dateKey);
      const [appointmentsResponse, optionsResponse, ...diaryResponses] = await Promise.all([
        appointmentsApi.list({
          date: filters.date,
          branchId: filters.branchId || undefined,
          doctorId: filters.doctorId || undefined,
          status: filters.status as Appointment['status'] | undefined,
        }),
        appointmentsApi.options(),
        ...week.map((date) =>
          appointmentsApi.list({
            date,
            branchId: filters.branchId || undefined,
            doctorId: filters.doctorId || undefined,
            status: filters.status as Appointment['status'] | undefined,
          }),
        ),
      ]);
      setAppointments(appointmentsResponse.data.appointments);
      setDiaryAppointments(diaryResponses.flatMap((response) => response.data.appointments));
      setOptions(optionsResponse.data);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load appointments.'));
    } finally {
      setIsLoading(false);
    }
  }, [filters, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters]);

  const paginatedAppointments = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return appointments.slice(start, start + pageSize);
  }, [appointments, currentPage]);

  const closeModal = () => {
    setModal(undefined);
    setSelectedAppointment(undefined);
    setFieldErrors({});
    setForm(emptyForm);
  };

  const openAdd = () => {
    setForm({ ...emptyForm, appointmentDate: filters.date });
    setFormCalendarMonth(monthStart(filters.date));
    setSelectedAppointment(undefined);
    setModal('ADD');
  };

  if (isLoading && appointments.length === 0) {
    return <PageLoader label="Loading visits" />;
  }

  const openEdit = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setForm({
      patientId: appointment.patientId,
      branchId: appointment.branchId,
      doctorId: appointment.doctorId,
      appointmentDate: appointment.appointmentDate.slice(0, 10),
      appointmentTime: appointment.appointmentTime,
      reason: appointment.reason ?? '',
      notes: appointment.notes ?? '',
    });
    setFormCalendarMonth(monthStart(appointment.appointmentDate.slice(0, 10)));
    setModal('EDIT');
  };

  const openSlotBooking = (date: string, time: string) => {
    setFilters((current) => ({ ...current, date: date || current.date }));
    setForm({
      ...emptyForm,
      appointmentDate: date || filters.date,
      appointmentTime: time,
    });
    setFormCalendarMonth(monthStart(date || filters.date));
    setSelectedAppointment(undefined);
    setFieldErrors({});
    setModal('ADD');
  };

  const openBookedSlot = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setFilters((current) => ({ ...current, date: appointment.appointmentDate.slice(0, 10) }));
    setModal('VISIT');
  };

  const updateForm = (field: keyof typeof emptyForm, value: string) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setForm((current) => ({ ...current, [field]: value }));
  };

  const saveAppointment = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = appointmentSchema.safeParse(form);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      if (modal === 'EDIT' && selectedAppointment) {
        await appointmentsApi.update(selectedAppointment.id, form);
        showSuccess('Appointment updated successfully');
      } else {
        await appointmentsApi.create(form);
        showSuccess('Appointment booked successfully');
      }

      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save appointment.'));
    }
  };

  const cancelAppointment = async () => {
    if (!selectedAppointment) {
      return;
    }

    try {
      await appointmentsApi.update(selectedAppointment.id, { status: 'CANCELLED' });
      showSuccess('Appointment cancelled successfully');
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to cancel appointment.'));
    }
  };

  const startVisit = async () => {
    if (!selectedAppointment) {
      return;
    }

    try {
      const response = await visitsApi.create({
        patientId: selectedAppointment.patientId,
        branchId: selectedAppointment.branchId,
        doctorId: selectedAppointment.doctorId,
        appointmentId: selectedAppointment.id,
        visitType,
        reasonForVisit: selectedAppointment.reason,
      });
      showSuccess('Visit started');
      closeModal();
      navigate(`/app/visits/${response.data.visit.id}`);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to start visit.'));
    }
  };

  return (
    <PullToRefresh onRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-950 md:hidden">Appointments</h2>
        </div>
        <button
          aria-label="New appointment"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          onClick={openAdd}
          title="New appointment"
          type="button"
        >
          <AddIcon /> <span className="hidden sm:inline">New Appointment</span>
        </button>
      </div>
      {isLoading ? (
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-teal-100 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
          <Loader className="size-4" label="Refreshing visits" />
          Refreshing visits
        </div>
      ) : null}

      <div className="mt-4 min-w-0">
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="mb-3 flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-teal-50 text-teal-700">
                <FaCalendarAlt aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-950">Visits Schedule</p>
                <p className="text-xs text-slate-500">
                  {parseDate(filters.date).toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                aria-label="Previous week"
                className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
                onClick={() => {
                  const nextDate = dateKey(addDays(parseDate(filters.date), -7));
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              <button
                className="h-9 rounded-md border border-teal-200 px-3 text-xs font-semibold text-teal-700"
                onClick={() => {
                  const nextDate = today();
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                Today
              </button>
              <button
                aria-label="Next week"
                className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
                onClick={() => {
                  const nextDate = dateKey(addDays(parseDate(filters.date), 7));
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <select
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={filters.branchId}
              onChange={(event) =>
                setFilters((current) => ({ ...current, branchId: event.target.value }))
              }
            >
              <option value="">All Branches</option>
              {options.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
            <select
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={filters.doctorId}
              onChange={(event) =>
                setFilters((current) => ({ ...current, doctorId: event.target.value }))
              }
            >
              <option value="">All Doctors</option>
              {options.doctors.map((doctor) => (
                <option key={doctor.id} value={doctor.id}>
                  {doctor.name}
                </option>
              ))}
            </select>
            <select
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({ ...current, status: event.target.value }))
              }
            >
              <option value="">All Status</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </div>

        <div className="mt-3">
          <AppointmentDiary
            appointments={diaryAppointments}
            doctorById={doctorById}
            patientById={patientById}
            selectedDate={filters.date}
            onBookSlot={openSlotBooking}
            onOpenAppointment={openBookedSlot}
          />
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="grid gap-3 md:hidden">
            {paginatedAppointments.map((appointment, index) => {
              const patient = patientById.get(appointment.patientId);
              const tone =
                appointment.status === 'SCHEDULED'
                  ? 'neutral'
                  : appointment.status === 'COMPLETED'
                    ? 'success'
                    : 'warning';

              return (
                <article
                  className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm"
                  key={appointment.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-teal-700">
                        {appointment.appointmentDate.slice(0, 10)} - {appointment.appointmentTime}
                      </p>
                      <h2 className="mt-1 truncate text-base font-semibold text-slate-950">
                        {patient ? patient.name : appointment.patientId}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        {patient?.patientNumber ?? 'Patient record'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-500">
                      #{(currentPage - 1) * pageSize + index + 1}
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-700">Doctor:</span>{' '}
                      {doctorById.get(appointment.doctorId) ?? '-'}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-700">Branch:</span>{' '}
                      {branchById.get(appointment.branchId) ?? '-'}
                    </p>
                    {appointment.reason ? (
                      <p className="break-words">
                        <span className="font-semibold text-slate-700">Reason:</span>{' '}
                        {appointment.reason}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <StatusBadge tone={tone}>{appointment.status}</StatusBadge>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <IconButton
                        label="Open patient"
                        onClick={() => navigate(`/app/patients/${appointment.patientId}`)}
                      >
                        <ViewIcon />
                      </IconButton>
                      <IconButton
                        label="Start visit"
                        onClick={() => {
                          setSelectedAppointment(appointment);
                          setModal('VISIT');
                        }}
                        tone="primary"
                      >
                        <ClinicalIcon />
                      </IconButton>
                      <IconButton
                        label="Edit appointment"
                        onClick={() => openEdit(appointment)}
                        tone="primary"
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        label="Cancel appointment"
                        onClick={() => {
                          setSelectedAppointment(appointment);
                          setModal('CANCEL');
                        }}
                        tone="danger"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </div>
                  </div>
                </article>
              );
            })}
            {!appointments.length ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
                <p className="font-semibold text-slate-800">No appointments found</p>
                <p className="mt-1 text-sm text-slate-500">
                  Book an appointment or adjust the filters.
                </p>
              </div>
            ) : null}
          </div>

          <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
            <table className="w-full min-w-[880px] text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="w-16 px-3 py-3">Sr No</th>
                  <th className="px-3 py-2.5">Time</th>
                  <th className="px-3 py-2.5">Patient</th>
                  <th className="px-3 py-2.5">Doctor</th>
                  <th className="px-3 py-2.5">Branch</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedAppointments.map((appointment, index) => {
                  const patient = patientById.get(appointment.patientId);

                  return (
                    <tr
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                      key={appointment.id}
                    >
                      <td className="px-3 py-2.5 font-medium text-slate-500">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{appointment.appointmentTime}</td>
                      <td className="px-3 py-2.5">
                        {patient
                          ? `${patient.name} (${patient.patientNumber})`
                          : appointment.patientId}
                      </td>
                      <td className="px-3 py-2.5">{doctorById.get(appointment.doctorId) ?? '-'}</td>
                      <td className="px-3 py-2.5">{branchById.get(appointment.branchId) ?? '-'}</td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          tone={
                            appointment.status === 'SCHEDULED'
                              ? 'neutral'
                              : appointment.status === 'COMPLETED'
                                ? 'success'
                                : 'warning'
                          }
                        >
                          {appointment.status}
                        </StatusBadge>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <IconButton
                            label="Open patient"
                            onClick={() => navigate(`/app/patients/${appointment.patientId}`)}
                          >
                            <ViewIcon />
                          </IconButton>
                          <IconButton
                            label="Start visit"
                            onClick={() => {
                              setSelectedAppointment(appointment);
                              setModal('VISIT');
                            }}
                            tone="primary"
                          >
                            <ClinicalIcon />
                          </IconButton>
                          <IconButton
                            label="Edit appointment"
                            onClick={() => openEdit(appointment)}
                            tone="primary"
                          >
                            <EditIcon />
                          </IconButton>
                          <IconButton
                            label="Cancel appointment"
                            onClick={() => {
                              setSelectedAppointment(appointment);
                              setModal('CANCEL');
                            }}
                            tone="danger"
                          >
                            <DeleteIcon />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={appointments.length}
            onPageChange={setCurrentPage}
          />
        </div>
      </div>

      {modal === 'ADD' || modal === 'EDIT' ? (
        <Modal
          title={modal === 'ADD' ? 'New Appointment' : 'Edit Appointment'}
          onClose={closeModal}
        >
          <form noValidate onSubmit={saveAppointment}>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Patient <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.patientId}
                  onChange={(event) => updateForm('patientId', event.target.value)}
                >
                  <option value="">Select Patient</option>
                  {options.patients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.name} - {patient.patientNumber}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.patientId} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.branchId}
                  onChange={(event) => updateForm('branchId', event.target.value)}
                >
                  <option value="">Select Branch</option>
                  {options.branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.branchId} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Doctor <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.doctorId}
                  onChange={(event) => updateForm('doctorId', event.target.value)}
                >
                  <option value="">Select Doctor</option>
                  {options.doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.doctorId} />
              </label>
              <div className="grid gap-3 lg:col-span-2 lg:grid-cols-[18rem_minmax(0,1fr)]">
                <div>
                  <p className="mb-2 text-sm font-medium text-slate-700">
                    Date <RequiredMark />
                  </p>
                  <CalendarPicker
                    month={formCalendarMonth}
                    selectedDate={form.appointmentDate}
                    onMonthChange={setFormCalendarMonth}
                    onSelectDate={(date) => {
                      updateForm('appointmentDate', date);
                      setFormCalendarMonth(monthStart(date));
                    }}
                  />
                  <FieldError message={fieldErrors.appointmentDate} />
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="grid h-9 w-9 place-items-center rounded-md bg-teal-50 text-teal-700">
                      <FaClock aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-950">
                        Time <RequiredMark />
                      </p>
                      <p className="text-xs text-slate-500">
                        {form.appointmentTime
                          ? timeLabel(form.appointmentTime)
                          : 'Select appointment time'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {timeSlots.map((slot) => {
                      const active = form.appointmentTime === slot;

                      return (
                        <button
                          className={`h-9 rounded-md border px-2 text-xs font-semibold ${
                            active
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-teal-50'
                          }`}
                          key={slot}
                          onClick={() => updateForm('appointmentTime', slot)}
                          type="button"
                        >
                          {timeLabel(slot)}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                    type="time"
                    value={form.appointmentTime}
                    onChange={(event) => updateForm('appointmentTime', event.target.value)}
                  />
                  <FieldError message={fieldErrors.appointmentTime} />
                </div>
              </div>
              <label className="text-sm font-medium text-slate-700">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.reason}
                  onChange={(event) => updateForm('reason', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                Notes
                <textarea
                  className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.notes}
                  onChange={(event) => updateForm('notes', event.target.value)}
                />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
                onClick={closeModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
                type="submit"
              >
                Save
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'CANCEL' && selectedAppointment ? (
        <Modal title="Cancel Appointment" onClose={closeModal}>
          <p className="text-sm text-slate-600">This will mark the appointment as cancelled.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              onClick={closeModal}
              type="button"
            >
              Close
            </button>
            <button
              className="rounded-md bg-rose-700 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => void cancelAppointment()}
              type="button"
            >
              Cancel Appointment
            </button>
          </div>
        </Modal>
      ) : null}

      {modal === 'VISIT' && selectedAppointment ? (
        <Modal title="Start Visit" onClose={closeModal}>
          <label className="block text-sm font-medium text-slate-700">
            Visit Type
            <select
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
              value={visitType}
              onChange={(event) => setVisitType(event.target.value as Visit['visitType'])}
            >
              <option>NEW_CONSULTATION</option>
              <option>FOLLOW_UP</option>
            </select>
          </label>
          <div className="mt-6 flex justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              onClick={closeModal}
              type="button"
            >
              Close
            </button>
            <button
              className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => void startVisit()}
              type="button"
            >
              Start Visit
            </button>
          </div>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

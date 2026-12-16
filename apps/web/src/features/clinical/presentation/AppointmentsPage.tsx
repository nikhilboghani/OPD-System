import { SearchSelect } from '@/shared/components/SearchSelect';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { FaCalendarAlt, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Loader, PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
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
const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const schedulerStartHour = 9;
const schedulerEndHour = 20;
const schedulerHourSlots = Array.from(
  { length: schedulerEndHour - schedulerStartHour + 1 },
  (_, index) => `${(schedulerStartHour + index).toString().padStart(2, '0')}:00`,
);
const schedulerHourHeight = 72;
const appointmentBlockMinutes = 45;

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

const timeLabel = (value: string) =>
  new Date(`2026-01-01T${value}:00`).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

const timeToMinutes = (value: string) => {
  const [hours = 0, minutes = 0] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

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

const AppointmentDiary = ({
  appointments,
  doctorById,
  patientById,
  selectedDate,
  onBookSlot,
  onOpenAppointment,
  onSelectDate,
}: {
  appointments: Appointment[];
  doctorById: Map<string, string>;
  patientById: Map<string, { id: string; patientNumber: string; name: string; mobile: string }>;
  selectedDate: string;
  onBookSlot: (date: string, time: string, doctorId?: string) => void;
  onOpenAppointment: (appointment: Appointment) => void;
  onSelectDate: (date: string) => void;
}) => {
  const visibleAppointments = Array.isArray(appointments)
    ? appointments.filter((appointment) => appointment && typeof appointment.id === 'string')
    : [];
  const days = weekDates(selectedDate);
  const timelineStart = schedulerStartHour * 60;
  const timelineEnd = schedulerEndHour * 60;
  const timelineMinutes = timelineEnd - timelineStart;
  const timelineHeight = (schedulerEndHour - schedulerStartHour) * schedulerHourHeight;
  const eventGroups = visibleAppointments.reduce<Map<string, Appointment[]>>(
    (groups, appointment) => {
      const appointmentTime =
        appointment.appointmentTime || `${schedulerStartHour.toString().padStart(2, '0')}:00`;
      groups.set(appointmentTime, [...(groups.get(appointmentTime) ?? []), appointment]);
      return groups;
    },
    new Map(),
  );

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 px-2 py-2">
        {days.map((day) => {
          const key = dateKey(day);
          const isSelected = key === selectedDate;
          const isToday = key === today();

          return (
            <button
              className={`mx-auto grid h-13 w-full max-w-16 place-items-center rounded-xl hover:ring-1 hover:ring-brand-200 text-xs font-semibold ${
                isSelected
                  ? 'bg-brand-700 text-white shadow-sm'
                  : isToday
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600'
              }`}
              key={key}
              onClick={() => onSelectDate(key)}
              type="button"
            >
              <span className="text-[10px] uppercase">{weekDays[day.getDay()]}</span>
              <span className="text-sm">{day.getDate()}</span>
            </button>
          );
        })}
      </div>

      <div className="relative grid grid-cols-[4rem_minmax(0,1fr)] overflow-y-auto bg-white">
        <div className="relative" style={{ height: timelineHeight }}>
          {schedulerHourSlots.slice(0, -1).map((slot) => (
            <div
              className="border-b border-slate-100 pr-2 pt-1 text-right text-[11px] font-medium whitespace-nowrap text-slate-500"
              key={slot}
              style={{ height: schedulerHourHeight }}
            >
              {timeLabel(slot)}
            </div>
          ))}
        </div>
        <div className="relative min-w-0" style={{ height: timelineHeight }}>
          {schedulerHourSlots.slice(0, -1).map((slot) => (
            <button
              aria-label={`Book ${timeLabel(slot)}`}
              className="block w-full border-b border-slate-100 text-left hover:bg-sky-50/60 focus-visible:relative"
              key={slot}
              onClick={() => onBookSlot(selectedDate, slot)}
              style={{ height: schedulerHourHeight }}
              type="button"
            />
          ))}
          {visibleAppointments.map((appointment) => {
            const patient = patientById.get(appointment.patientId);
            const appointmentTime =
              appointment.appointmentTime || `${schedulerStartHour.toString().padStart(2, '0')}:00`;
            const startMinutes = timeToMinutes(appointmentTime);
            const clampedStart = Math.min(Math.max(startMinutes, timelineStart), timelineEnd);
            const group = eventGroups.get(appointmentTime) ?? [appointment];
            const groupIndex = Math.max(
              group.findIndex((item) => item.id === appointment.id),
              0,
            );
            const width = 100 / group.length;
            const top = ((clampedStart - timelineStart) / timelineMinutes) * timelineHeight;
            const height = (appointmentBlockMinutes / timelineMinutes) * timelineHeight;
            const isCancelled = appointment.status === 'CANCELLED';
            const isCompleted = appointment.status === 'COMPLETED';

            return (
              <button
                className={`@container absolute overflow-hidden rounded-xl border-l-4 px-2 py-1 text-left shadow-sm ring-1 ring-white/70 sm:px-4 ${
                  isCancelled
                    ? 'border-l-amber-500 bg-amber-50 text-amber-950'
                    : isCompleted
                      ? 'border-l-emerald-500 bg-emerald-50 text-emerald-950'
                      : 'border-l-brand-500 bg-brand-50 text-slate-950'
                }`}
                key={appointment.id}
                onClick={() => onOpenAppointment(appointment)}
                style={{
                  height: Math.max(height, 48),
                  left: `calc(${groupIndex * width}% + 0.25rem)`,
                  top,
                  width: `calc(${width}% - 0.5rem)`,
                }}
                type="button"
              >
                <p className="truncate text-xs font-bold @xs:pr-28 @xs:text-sm">
                  {patient?.name ?? appointment.patientId}
                </p>
                <p className="truncate text-[11px] leading-3 font-medium opacity-80 @xs:pr-28 @xs:text-xs">
                  {timeLabel(appointmentTime)} - {doctorById.get(appointment.doctorId) ?? 'Doctor'}
                </p>
                <p className="truncate text-[10px] leading-3 font-semibold uppercase opacity-80 @xs:absolute @xs:top-1/2 @xs:right-4 @xs:-translate-y-1/2 @xs:rounded-full @xs:bg-white/75 @xs:px-3 @xs:py-1">
                  {appointment.status}
                </p>
              </button>
            );
          })}
          {!visibleAppointments.length ? (
            <div className="pointer-events-none absolute inset-x-4 top-8 rounded-lg border border-dashed border-slate-200 bg-white/80 px-4 py-5 text-center">
              <p className="text-sm font-semibold text-slate-700">No appointments booked</p>
              <p className="mt-1 text-xs text-slate-500">Tap any time row to create one.</p>
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-3 py-2 text-xs text-slate-500">
        <span>
          {visibleAppointments.length} appointment{visibleAppointments.length === 1 ? '' : 's'}
        </span>
        <span>
          {parseDate(selectedDate).toLocaleDateString('en-IN', {
            weekday: 'long',
            day: '2-digit',
            month: 'short',
          })}
        </span>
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
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ date: today(), branchId: '', doctorId: '', status: '' });
  const [form, setForm] = useState(emptyForm);
  const [modal, setModal] = useState<'ADD' | 'EDIT' | 'CANCEL' | 'VISIT'>();
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment>();
  const [visitType, setVisitType] = useState<Visit['visitType']>('NEW_CONSULTATION');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isLoading, setIsLoading] = useState(true);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const patientById = useMemo(
    () => new Map(options.patients.map((patient) => [patient.id, patient])),
    [options.patients],
  );
  const doctorById = useMemo(
    () => new Map(options.doctors.map((doctor) => [doctor.id, doctor.name])),
    [options.doctors],
  );

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const [appointmentsResponse, optionsResponse] = await Promise.all([
        appointmentsApi.list({
          date: filters.date,
          branchId: filters.branchId || undefined,
          doctorId: filters.doctorId || undefined,
          status: filters.status as Appointment['status'] | undefined,
        }),
        appointmentsApi.options(),
      ]);
      setAppointments(appointmentsResponse.data.appointments);
      setDiaryAppointments(appointmentsResponse.data.appointments);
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

  const closeModal = () => {
    setModal(undefined);
    setSelectedAppointment(undefined);
    setFieldErrors({});
    setForm(emptyForm);
  };

  const openAdd = () => {
    setForm({ ...emptyForm, appointmentDate: filters.date });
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
    setModal('EDIT');
  };

  const openSlotBooking = (date: string, time: string, doctorId?: string) => {
    setFilters((current) => ({ ...current, date: date || current.date }));
    setForm({
      ...emptyForm,
      appointmentDate: date || filters.date,
      appointmentTime: time,
      doctorId: doctorId ?? filters.doctorId,
    });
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
          <h2 className="text-base font-bold tracking-tight text-slate-950 sm:text-2xl">
            Visit calendar
          </h2>
        </div>
        <button
          aria-label="New appointment"
          className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
          onClick={openAdd}
          title="New appointment"
          type="button"
        >
          <AddIcon />{' '}
          <span>
            New<span className="sm:inline hidden"> Appointment</span>
          </span>
        </button>
      </div>
      {isLoading ? (
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
          <Loader className="size-4" label="Refreshing visits" />
          Refreshing visits
        </div>
      ) : null}

      <div className="mt-4 min-w-0">
        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="sm:mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-brand-50 text-brand-700">
                <FaCalendarAlt aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-950">
                  {diaryAppointments.length}{' '}
                  {diaryAppointments.length === 1 ? 'appointment' : 'appointments'}
                </p>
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
                aria-label="Previous day"
                className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
                onClick={() => {
                  const nextDate = dateKey(addDays(parseDate(filters.date), -1));
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                <FaChevronLeft aria-hidden="true" />
              </button>
              <button
                className="h-9 rounded-md border border-brand-200 px-3 text-xs font-semibold text-brand-700"
                onClick={() => {
                  const nextDate = today();
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                Today
              </button>
              <button
                aria-label="Next day"
                className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-700"
                onClick={() => {
                  const nextDate = dateKey(addDays(parseDate(filters.date), 1));
                  setFilters((current) => ({ ...current, date: nextDate }));
                }}
                type="button"
              >
                <FaChevronRight aria-hidden="true" />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            aria-controls="appointment-filters"
            className="mt-2 flex w-full items-center justify-between border-t border-slate-100 text-sm font-medium sm:hidden"
          >
            <span className="truncate text-slate-600">
              {[
                options.branches.find((b) => b.id === filters.branchId)?.name,
                options.doctors.find((d) => d.id === filters.doctorId)?.name,
                filters.status.toLowerCase(),
              ]
                .filter(Boolean)
                .join(' / ') || 'All appointments'}
            </span>
            <span className="shrink-0 pl-2 font-semibold text-brand-700">
              {showFilters ? 'Hide filters' : 'Filters'}
            </span>
          </button>
          <div
            id="appointment-filters"
            className={
              (showFilters ? 'grid' : 'hidden') + ' grid-cols-2 gap-2 sm:grid sm:grid-cols-3'
            }
          >
            <SearchSelect
              label="Branch"
              value={filters.branchId}
              onChange={(nextValue) =>
                setFilters((current) => ({ ...current, branchId: nextValue }))
              }
              options={[
                { value: '', label: 'All branches' },
                ...options.branches.map((item) => ({ value: item.id, label: item.name })),
              ]}
              className="col-span-2 sm:col-span-1 w-full rounded-md border border-slate-300 bg-slate-50 px-3"
            />
            <SearchSelect
              label="Doctor"
              value={filters.doctorId}
              onChange={(nextValue) =>
                setFilters((current) => ({ ...current, doctorId: nextValue }))
              }
              options={[
                { value: '', label: 'All doctors' },
                ...options.doctors.map((item) => ({ value: item.id, label: item.name })),
              ]}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3"
            />
            <SearchSelect
              label="Status"
              value={filters.status}
              onChange={(nextValue) => setFilters((current) => ({ ...current, status: nextValue }))}
              options={[
                { value: '', label: 'All statuses' },
                'SCHEDULED',
                'COMPLETED',
                'CANCELLED',
              ]}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3"
            />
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
            onSelectDate={(date) => setFilters((current) => ({ ...current, date }))}
          />
        </div>
      </div>

      {modal === 'ADD' || modal === 'EDIT' ? (
        <Modal
          title={modal === 'ADD' ? 'New Appointment' : 'Edit Appointment'}
          onClose={closeModal}
        >
          <form noValidate onSubmit={saveAppointment}>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Patient <RequiredMark />
                <SearchSelect
                  label="Patient"
                  value={form.patientId}
                  onChange={(nextValue) => updateForm('patientId', nextValue)}
                  options={options.patients.map((patient) => ({
                    value: patient.id,
                    label: patient.name + ' - ' + patient.patientNumber,
                    keywords: patient.mobile,
                  }))}
                  placeholder="Select patient"
                  required
                />
                <FieldError message={fieldErrors.patientId} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <SearchSelect
                  label="Branch"
                  value={form.branchId}
                  onChange={(nextValue) => updateForm('branchId', nextValue)}
                  options={options.branches.map((item) => ({ value: item.id, label: item.name }))}
                  placeholder="Select branch"
                  required
                />
                <FieldError message={fieldErrors.branchId} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Doctor <RequiredMark />
                <SearchSelect
                  label="Doctor"
                  value={form.doctorId}
                  onChange={(nextValue) => updateForm('doctorId', nextValue)}
                  options={options.doctors.map((item) => ({ value: item.id, label: item.name }))}
                  placeholder="Select doctor"
                  required
                />
                <FieldError message={fieldErrors.doctorId} />
              </label>
              <div className="grid gap-3 min-[375px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:col-span-2 sm:grid-cols-2 sm:gap-4">
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Date <RequiredMark />
                  <input
                    className="mt-1 min-w-0 w-full rounded-md border border-slate-300 px-2 py-2 sm:px-3"
                    type="date"
                    value={form.appointmentDate}
                    onChange={(event) => updateForm('appointmentDate', event.target.value)}
                  />
                  <FieldError message={fieldErrors.appointmentDate} />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Time <RequiredMark />
                  <input
                    className="mt-1 min-w-0 w-full rounded-md border border-slate-300 px-2 py-2 sm:px-3"
                    type="time"
                    value={form.appointmentTime}
                    onChange={(event) => updateForm('appointmentTime', event.target.value)}
                  />
                  <FieldError message={fieldErrors.appointmentTime} />
                </label>
              </div>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Reason for appointment"
                  value={form.reason}
                  onChange={(event) => updateForm('reason', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Notes
                <textarea
                  className="mt-1 min-h-20 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Add booking instructions or notes"
                  value={form.notes}
                  onChange={(event) => updateForm('notes', event.target.value)}
                />
              </label>
            </div>
            <div className="form-actions">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
                onClick={closeModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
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
          <div className="form-actions">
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
        <Modal title="Appointment" onClose={closeModal}>
          <div className="mb-4 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">
              {patientById.get(selectedAppointment.patientId)?.name ??
                selectedAppointment.patientId}
            </p>
            <p className="mt-1">
              {timeLabel(selectedAppointment.appointmentTime)} ·{' '}
              {doctorById.get(selectedAppointment.doctorId) ?? 'Doctor'}
            </p>
          </div>
          <label className="block text-sm font-medium text-slate-700">
            Visit Type
            <SearchSelect
              label="Visit type"
              value={visitType}
              onChange={(nextValue) => setVisitType(nextValue as Visit['visitType'])}
              options={['NEW_CONSULTATION', 'FOLLOW_UP']}
            />
          </label>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              onClick={() => openEdit(selectedAppointment)}
              type="button"
            >
              Edit
            </button>
            <button
              className="rounded-md border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700"
              onClick={() => setModal('CANCEL')}
              type="button"
            >
              Cancel Appointment
            </button>
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              onClick={closeModal}
              type="button"
            >
              Close
            </button>
            <button
              className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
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

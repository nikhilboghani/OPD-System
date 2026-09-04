import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon, ClinicalIcon, DeleteIcon, EditIcon, IconButton, ViewIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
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

export const AppointmentsPage = () => {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [options, setOptions] = useState<AppointmentOptions>({ branches: [], doctors: [], patients: [] });
  const [filters, setFilters] = useState({ date: today(), branchId: '', doctorId: '', status: '' });
  const [form, setForm] = useState(emptyForm);
  const [modal, setModal] = useState<'ADD' | 'EDIT' | 'CANCEL' | 'VISIT'>();
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment>();
  const [visitType, setVisitType] = useState<Visit['visitType']>('NEW_CONSULTATION');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [currentPage, setCurrentPage] = useState(1);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const patientById = useMemo(() => new Map(options.patients.map((patient) => [patient.id, patient])), [options.patients]);
  const branchById = useMemo(() => new Map(options.branches.map((branch) => [branch.id, branch.name])), [options.branches]);
  const doctorById = useMemo(() => new Map(options.doctors.map((doctor) => [doctor.id, doctor.name])), [options.doctors]);

  const load = useCallback(async () => {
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
      setOptions(optionsResponse.data);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load appointments.'));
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
    setForm(emptyForm);
    setSelectedAppointment(undefined);
    setModal('ADD');
  };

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
      navigate(`/app/visits/${response.data.visit.id}`);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to start visit.'));
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Simple scheduling for patients, doctors and branches.</p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white" onClick={openAdd} type="button">
          <AddIcon /> New Appointment
        </button>
      </div>

      <div className="mt-4 bg-white p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" type="date" value={filters.date} onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))} />
          <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filters.branchId} onChange={(event) => setFilters((current) => ({ ...current, branchId: event.target.value }))}>
            <option value="">All Branches</option>
            {options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
          <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filters.doctorId} onChange={(event) => setFilters((current) => ({ ...current, doctorId: event.target.value }))}>
            <option value="">All Doctors</option>
            {options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
          </select>
          <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
            <option value="">All Status</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="mt-3 overflow-x-auto border-y border-slate-200">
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
                  <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={appointment.id}>
                    <td className="px-3 py-2.5 font-medium text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                    <td className="px-3 py-2.5 font-semibold">{appointment.appointmentTime}</td>
                    <td className="px-3 py-2.5">{patient ? `${patient.name} (${patient.patientNumber})` : appointment.patientId}</td>
                    <td className="px-3 py-2.5">{doctorById.get(appointment.doctorId) ?? '-'}</td>
                    <td className="px-3 py-2.5">{branchById.get(appointment.branchId) ?? '-'}</td>
                    <td className="px-3 py-2.5"><StatusBadge tone={appointment.status === 'SCHEDULED' ? 'neutral' : appointment.status === 'COMPLETED' ? 'success' : 'warning'}>{appointment.status}</StatusBadge></td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <IconButton label="Open patient" onClick={() => navigate(`/app/patients/${appointment.patientId}`)}><ViewIcon /></IconButton>
                        <IconButton label="Start visit" onClick={() => { setSelectedAppointment(appointment); setModal('VISIT'); }} tone="primary"><ClinicalIcon /></IconButton>
                        <IconButton label="Edit appointment" onClick={() => openEdit(appointment)} tone="primary"><EditIcon /></IconButton>
                        <IconButton label="Cancel appointment" onClick={() => { setSelectedAppointment(appointment); setModal('CANCEL'); }} tone="danger"><DeleteIcon /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Pagination currentPage={currentPage} pageSize={pageSize} totalItems={appointments.length} onPageChange={setCurrentPage} />
        </div>
      </div>

      {(modal === 'ADD' || modal === 'EDIT') ? (
        <Modal title={modal === 'ADD' ? 'New Appointment' : 'Edit Appointment'} onClose={closeModal}>
          <form noValidate onSubmit={saveAppointment}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Patient <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.patientId} onChange={(event) => updateForm('patientId', event.target.value)}><option value="">Select Patient</option>{options.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name} - {patient.patientNumber}</option>)}</select><FieldError message={fieldErrors.patientId} /></label>
              <label className="text-sm font-medium text-slate-700">Branch <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.branchId} onChange={(event) => updateForm('branchId', event.target.value)}><option value="">Select Branch</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><FieldError message={fieldErrors.branchId} /></label>
              <label className="text-sm font-medium text-slate-700">Doctor <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.doctorId} onChange={(event) => updateForm('doctorId', event.target.value)}><option value="">Select Doctor</option>{options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select><FieldError message={fieldErrors.doctorId} /></label>
              <label className="text-sm font-medium text-slate-700">Date <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="date" value={form.appointmentDate} onChange={(event) => updateForm('appointmentDate', event.target.value)} /><FieldError message={fieldErrors.appointmentDate} /></label>
              <label className="text-sm font-medium text-slate-700">Time <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="time" value={form.appointmentTime} onChange={(event) => updateForm('appointmentTime', event.target.value)} /><FieldError message={fieldErrors.appointmentTime} /></label>
              <label className="text-sm font-medium text-slate-700">Reason<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.reason} onChange={(event) => updateForm('reason', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Notes<textarea className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2" value={form.notes} onChange={(event) => updateForm('notes', event.target.value)} /></label>
            </div>
            <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button><button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save</button></div>
          </form>
        </Modal>
      ) : null}

      {modal === 'CANCEL' && selectedAppointment ? (
        <Modal title="Cancel Appointment" onClose={closeModal}>
          <p className="text-sm text-slate-600">This will mark the appointment as cancelled.</p>
          <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Close</button><button className="rounded-md bg-rose-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => void cancelAppointment()} type="button">Cancel Appointment</button></div>
        </Modal>
      ) : null}

      {modal === 'VISIT' && selectedAppointment ? (
        <Modal title="Start Visit" onClose={closeModal}>
          <label className="block text-sm font-medium text-slate-700">Visit Type<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={visitType} onChange={(event) => setVisitType(event.target.value as Visit['visitType'])}><option>NEW_CONSULTATION</option><option>FOLLOW_UP</option></select></label>
          <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Close</button><button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => void startVisit()} type="button">Start Visit</button></div>
        </Modal>
      ) : null}
    </section>
  );
};

import { useAuthStore } from '@/features/auth/application/auth.store';
import { SearchSelect } from '@/shared/components/SearchSelect';
import { FiArrowUpRight, FiCalendar } from 'react-icons/fi';
import { PatientOverview } from './PatientOverview';
import { VisitSummaries } from './VisitSummaries';
import { PatientInformation, AllergyList, NoteList } from './PatientSections';
import { PatientHeader } from './PatientHeader';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import {
  appointmentsApi,
  billingApi,
  clinicalSettingsApi,
  patientsApi,
  visitsApi,
  type AppointmentOptions,
  type BillingSummary,
  type ClinicalSetting,
  type Patient,
  type PatientAllergy,
  type PatientNote,
  type Visit,
} from '../infrastructure/clinical.api';
import { PatientFields } from './PatientFields';

const patientSchema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: z.string().trim().optional(),
    mobile: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/, 'Enter a valid phone number with country code'),
    alternateMobile: z.string().trim().optional(),
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
    age: z.coerce.number().int().min(0).max(130).optional(),
    dateOfBirth: z.string().optional(),
    bloodGroup: z.string().trim().optional(),
    occupation: z.string().trim().optional(),
    locality: z.string().trim().optional(),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    pincode: z.string().trim().optional(),
    address: z.string().trim().optional(),
    referredBy: z.string().trim().optional(),
    emergencyContactName: z.string().trim().optional(),
    emergencyContactPhone: z.string().trim().optional(),
    profilePhoto: z.string().trim().optional(),
  })
  .refine((value) => value.age !== undefined || Boolean(value.dateOfBirth), {
    message: 'Age or date of birth is required',
    path: ['age'],
  });

const allergySchema = z.object({
  customName: z.string().trim().min(1, 'Allergy name is required'),
  type: z.enum(['DRUG', 'FOOD', 'OTHER']),
  notes: z.string().trim().optional(),
});
const noteSchema = z.object({
  note: z.string().trim().min(1, 'Note is required'),
});

function revealTab(button: HTMLButtonElement | null) {
  const nav = button?.parentElement;
  if (!nav || !button) return;
  const { left, right } = button.getBoundingClientRect();
  const bounds = nav.getBoundingClientRect();
  if (left < bounds.left) nav.scrollLeft += left - bounds.left - 8;
  else if (right > bounds.right) nav.scrollLeft += right - bounds.right + 8;
}

const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();

export const PatientProfilePage = () => {
  const isDoctor = useAuthStore((state) => state.currentUser?.role === 'DOCTOR');
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient>();
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [notes, setNotes] = useState<PatientNote[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [billingSummary, setBillingSummary] = useState<BillingSummary>({
    total: 0,
    paid: 0,
    due: 0,
    credit: 0,
  });
  const [options, setOptions] = useState<AppointmentOptions>({
    branches: [],
    doctors: [],
    patients: [],
  });
  const [masters, setMasters] = useState<Record<string, ClinicalSetting[]>>({});
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState<
    'EDIT_PATIENT' | 'APPOINTMENT' | 'VISIT' | 'ALLERGY' | 'NOTE'
  >();
  const [selectedAllergy, setSelectedAllergy] = useState<PatientAllergy>();
  const [selectedNote, setSelectedNote] = useState<PatientNote>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [patientForm, setPatientForm] = useState({
    firstName: '',
    lastName: '',
    mobile: '',
    alternateMobile: '',
    email: '',
    gender: 'MALE' as Patient['gender'],
    age: undefined as number | undefined,
    dateOfBirth: '',
    bloodGroup: '',
    occupation: '',
    locality: '',
    city: '',
    state: '',
    pincode: '',
    address: '',
    referredBy: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    profilePhoto: undefined as string | undefined,
  });
  const [appointmentForm, setAppointmentForm] = useState({
    branchId: '',
    doctorId: '',
    appointmentDate: '',
    appointmentTime: '',
    reason: '',
    notes: '',
  });
  const [visitForm, setVisitForm] = useState({
    branchId: '',
    doctorId: '',
    visitType: 'NEW_CONSULTATION' as Visit['visitType'],
    reasonForVisit: '',
  });
  const [allergyForm, setAllergyForm] = useState({
    customName: '',
    type: 'DRUG' as PatientAllergy['type'],
    notes: '',
  });
  const [noteForm, setNoteForm] = useState({ note: '' });
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    if (!patientId) {
      return;
    }

    try {
      const [
        profileResponse,
        visitsResponse,
        billingResponse,
        optionsResponse,
        complaints,
        diagnoses,
        treatments,
        advice,
      ] = await Promise.all([
        patientsApi.get(patientId),
        visitsApi.listByPatient(patientId),
        billingApi.listByPatient(patientId),
        appointmentsApi.options(),
        clinicalSettingsApi.list('COMPLAINT'),
        clinicalSettingsApi.list('DIAGNOSIS'),
        clinicalSettingsApi.list('TREATMENT'),
        clinicalSettingsApi.list('ADVICE'),
      ]);
      setPatient(profileResponse.data.patient);
      setAllergies(profileResponse.data.allergies);
      setNotes(profileResponse.data.notes);
      setVisits(visitsResponse.data.visits);
      setBillingSummary(billingResponse.data.summary);
      setOptions(optionsResponse.data);
      setMasters({
        COMPLAINT: complaints.data.settings,
        DIAGNOSIS: diagnoses.data.settings,
        TREATMENT: treatments.data.settings,
        ADVICE: advice.data.settings,
      });
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load patient profile.'));
    }
  }, [patientId, showError]);

  useEffect(() => {
    window.scrollTo(0, 0);
    void load();
  }, [load]);

  const masterOptions = useMemo(
    () => ({
      complaints: masters.COMPLAINT ?? [],
      diagnoses: masters.DIAGNOSIS ?? [],
      treatments: masters.TREATMENT ?? [],
      advice: masters.ADVICE ?? [],
    }),
    [masters],
  );

  const closeModal = () => {
    setModal(undefined);

    setSelectedAllergy(undefined);
    setSelectedNote(undefined);
    setFieldErrors({});
  };

  const openEditPatient = () => {
    setPatientForm({
      firstName: patient?.firstName ?? '',
      lastName: patient?.lastName ?? '',
      mobile: patient?.mobile ?? '',
      alternateMobile: patient?.alternateMobile ?? '',
      email: patient?.email ?? '',
      gender: patient?.gender ?? 'MALE',
      age: patient?.age,
      dateOfBirth: patient?.dateOfBirth?.slice(0, 10) ?? '',
      bloodGroup: patient?.bloodGroup ?? '',
      occupation: patient?.occupation ?? '',
      locality: patient?.locality ?? '',
      city: patient?.city ?? '',
      state: patient?.state ?? '',
      pincode: patient?.pincode ?? '',
      address: patient?.address ?? '',
      referredBy: patient?.referredBy ?? '',
      emergencyContactName: patient?.emergencyContactName ?? '',
      emergencyContactPhone: patient?.emergencyContactPhone ?? '',
      profilePhoto: patient?.profilePhoto,
    });
    setFieldErrors({});
    setModal('EDIT_PATIENT');
  };

  const updatePatientField = (
    field: keyof typeof patientForm,
    value: string | number | undefined,
  ) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setPatientForm((current) => ({ ...current, [field]: value }));
  };

  const savePatient = async (event: FormEvent) => {
    event.preventDefault();

    if (!patientId) {
      return;
    }

    const parsed = patientSchema.safeParse(patientForm);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      const response = await patientsApi.update(patientId, {
        firstName: patientForm.firstName.trim(),
        lastName: patientForm.lastName.trim() || undefined,
        mobile: patientForm.mobile.trim(),
        alternateMobile: patientForm.alternateMobile.trim() || undefined,
        email: patientForm.email.trim() || undefined,
        gender: patientForm.gender,
        age: patientForm.age,
        dateOfBirth: patientForm.dateOfBirth || undefined,
        bloodGroup: patientForm.bloodGroup.trim() || undefined,
        occupation: patientForm.occupation.trim() || undefined,
        locality: patientForm.locality.trim() || undefined,
        city: patientForm.city.trim() || undefined,
        state: patientForm.state.trim() || undefined,
        pincode: patientForm.pincode.trim() || undefined,
        address: patientForm.address.trim() || undefined,
        referredBy: patientForm.referredBy.trim() || undefined,
        emergencyContactName: patientForm.emergencyContactName.trim() || undefined,
        emergencyContactPhone: patientForm.emergencyContactPhone.trim() || undefined,
        profilePhoto:
          patientForm.profilePhoto === '' ? '' : patientForm.profilePhoto?.trim() || undefined,
      });
      setPatient(response.data.patient);
      showSuccess('Patient details updated successfully');
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to update patient.'));
    }
  };

  const bookAppointment = async (event: FormEvent) => {
    event.preventDefault();

    if (!patientId) {
      return;
    }

    const schema = z.object({
      branchId: z.string().min(1, 'Branch is required'),
      doctorId: z.string().min(1, 'Doctor is required'),
      appointmentDate: z.string().min(1, 'Date is required'),
      appointmentTime: z.string().min(1, 'Time is required'),
    });
    const parsed = schema.safeParse(appointmentForm);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      await appointmentsApi.create({ ...appointmentForm, patientId });
      setAppointmentForm({
        branchId: '',
        doctorId: '',
        appointmentDate: '',
        appointmentTime: '',
        reason: '',
        notes: '',
      });
      showSuccess('Appointment booked successfully');
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to book appointment.'));
    }
  };

  const startVisit = async (event: FormEvent) => {
    event.preventDefault();

    if (!patientId) {
      return;
    }

    const schema = z.object({
      branchId: z.string().min(1, 'Branch is required'),
      doctorId: z.string().optional(),
      visitType: z.enum(['NEW_CONSULTATION', 'FOLLOW_UP']),
    });
    const parsed = schema.safeParse(visitForm);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      const response = await visitsApi.create({ ...visitForm, patientId });
      showSuccess('Visit started');
      navigate(`/app/visits/${response.data.visit.id}`);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to start visit.'));
    }
  };

  const addAllergy = async (event: FormEvent) => {
    event.preventDefault();

    if (!patientId) {
      return;
    }

    const parsed = allergySchema.safeParse(allergyForm);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      if (selectedAllergy) {
        const response = await patientsApi.updateAllergy(
          patientId,
          selectedAllergy.id,
          allergyForm,
        );
        setAllergies((current) =>
          current.map((allergy) =>
            allergy.id === selectedAllergy.id ? response.data.allergy : allergy,
          ),
        );
        showSuccess('Allergy updated successfully');
      } else {
        const response = await patientsApi.addAllergy(patientId, allergyForm);
        setAllergies((current) => [response.data.allergy, ...current]);
        showSuccess('Allergy added successfully');
      }
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to add allergy.'));
    }
  };

  const openAddAllergy = () => {
    setSelectedAllergy(undefined);
    setAllergyForm({ customName: '', type: 'DRUG', notes: '' });
    setFieldErrors({});
    setModal('ALLERGY');
  };

  const openEditAllergy = (allergy: PatientAllergy) => {
    setSelectedAllergy(allergy);
    setAllergyForm({
      customName: allergy.customName ?? '',
      type: allergy.type,
      notes: allergy.notes ?? '',
    });
    setFieldErrors({});
    setModal('ALLERGY');
  };

  const deactivateAllergy = async (allergy: PatientAllergy) => {
    if (!patientId) {
      return;
    }

    try {
      const response = await patientsApi.updateAllergy(patientId, allergy.id, { isActive: false });
      setAllergies((current) =>
        current.map((item) => (item.id === allergy.id ? response.data.allergy : item)),
      );
      showSuccess('Allergy deactivated successfully');
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to deactivate allergy.'));
    }
  };

  const openAddNote = () => {
    setSelectedNote(undefined);
    setNoteForm({ note: '' });
    setFieldErrors({});
    setModal('NOTE');
  };

  const openEditNote = (note: PatientNote) => {
    setSelectedNote(note);
    setNoteForm({ note: note.note });
    setFieldErrors({});
    setModal('NOTE');
  };

  const saveNote = async (event: FormEvent) => {
    event.preventDefault();

    if (!patientId) {
      return;
    }

    const parsed = noteSchema.safeParse(noteForm);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      if (selectedNote) {
        const response = await patientsApi.updateNote(patientId, selectedNote.id, {
          note: noteForm.note.trim(),
        });
        setNotes((current) =>
          current.map((note) => (note.id === selectedNote.id ? response.data.note : note)),
        );
        showSuccess('Note updated successfully');
      } else {
        const response = await patientsApi.addNote(patientId, { note: noteForm.note.trim() });
        setNotes((current) => [response.data.note, ...current]);
        showSuccess('Note added successfully');
      }

      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save note.'));
    }
  };

  const deactivateNote = async (note: PatientNote) => {
    if (!patientId) {
      return;
    }

    try {
      const response = await patientsApi.updateNote(patientId, note.id, { isActive: false });
      setNotes((current) =>
        current.map((item) => (item.id === note.id ? response.data.note : item)),
      );
      showSuccess('Note removed successfully');
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to remove note.'));
    }
  };

  if (!patient) {
    return <PageLoader label="Loading patient" />;
  }

  const activeAllergies = allergies.filter((allergy) => allergy.isActive);
  const completedVisits = visits.filter((visit) => visit.status === 'COMPLETED');
  const prescriptionVisits = visits.filter(
    (visit) =>
      visit.medicines?.length ||
      visit.advice?.length ||
      visit.diagnoses?.length ||
      visit.status === 'COMPLETED',
  );
  const patientContext = (
    <p className="mb-4 rounded-xl bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-900">
      {patientName(patient)} &middot; {patient.patientNumber}
    </p>
  );
  const tabItems = [
    { key: 'OVERVIEW', label: 'Overview' },
    { key: 'TIMELINE', label: 'Timeline' },
    { key: 'PRESCRIPTIONS', label: 'Prescriptions' },
    { key: 'DEMOGRAPHICS', label: 'Demographics' },
    { key: 'ALLERGIES', label: 'Allergies' },
    { key: 'NOTES', label: 'Notes' },
  ] as const;

  const activeTab =
    tabItems.find(({ key }) => key.toLowerCase() === params.get('tab'))?.key ?? 'OVERVIEW';
  const navigation = (
    <nav
      aria-label="Patient record"
      className="app-tab-scroll flex items-center gap-1 overflow-x-auto border-t border-slate-200 px-2 md:gap-5 md:px-6 xl:gap-8"
    >
      {tabItems.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          ref={activeTab === key ? revealTab : undefined}
          aria-current={activeTab === key ? 'page' : undefined}
          onClick={() => {
            const next = new URLSearchParams(params);
            next.delete('page');
            if (key === 'OVERVIEW') next.delete('tab');
            else next.set('tab', key.toLowerCase());
            setParams(next, { replace: true });
          }}
          className={
            'h-11 shrink-0 border-b-2 px-2.5 md:px-0 text-[13px] font-medium min-[390px]:text-sm md:h-12 ' +
            (activeTab === key
              ? 'border-brand-700 font-semibold text-brand-700 max-md:bg-brand-50/60'
              : 'border-transparent text-slate-600 hover:text-brand-700')
          }
        >
          <span className="md:hidden">{key === 'DEMOGRAPHICS' ? 'Details' : label}</span>
          <span className="hidden md:inline">{label}</span>
        </button>
      ))}
      <Link
        className="hidden md:inline-flex h-12 items-center gap-1 text-sm font-medium text-slate-600 hover:text-brand-700 md:ml-auto"
        to={'/app/patients/' + patient.id + '/billing'}
      >
        Billing <FiArrowUpRight aria-hidden="true" />
      </Link>
    </nav>
  );

  return (
    <PullToRefresh onRefresh={load}>
      <PatientHeader
        patient={patient}
        billing={billingSummary}
        navigation={navigation}
        allergyText={activeAllergies
          .map((item) => item.customName || item.allergyMasterId || 'Selected allergy')
          .join(', ')}
      >
        <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-3">
          <button
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/10 px-1 text-[13px] font-semibold text-white hover:bg-white/20 sm:flex-none sm:px-4 sm:text-sm"
            onClick={() => setModal('APPOINTMENT')}
            type="button"
            aria-label="Book appointment"
          >
            <FiCalendar aria-hidden="true" className="hidden min-[370px]:block" />
            Book appointment
          </button>
          <button
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-sm font-bold text-brand-900 hover:bg-brand-50 sm:px-5"
            onClick={() => setModal('VISIT')}
            type="button"
          >
            <AddIcon /> Start visit
          </button>
        </div>
      </PatientHeader>

      {activeTab === 'OVERVIEW' && (
        <PatientOverview
          key={patient.id}
          patient={patient}
          visits={visits}
          options={options}
          masters={masterOptions}
          allergies={activeAllergies}
          onEdit={openEditPatient}
          onAddAllergy={openAddAllergy}
        />
      )}

      {(activeTab === 'TIMELINE' || activeTab === 'PRESCRIPTIONS') && (
        <div className="mt-4">
          <VisitSummaries
            key={activeTab}
            mode={activeTab === 'TIMELINE' ? 'timeline' : 'prescriptions'}
            visits={activeTab === 'TIMELINE' ? completedVisits : prescriptionVisits}
            masters={masterOptions}
            options={options}
          />
        </div>
      )}
      {activeTab === 'DEMOGRAPHICS' && (
        <PatientInformation patient={patient} onEdit={openEditPatient} />
      )}
      {activeTab === 'ALLERGIES' && (
        <AllergyList
          allergies={allergies}
          onAdd={openAddAllergy}
          onEdit={openEditAllergy}
          onRemove={deactivateAllergy}
        />
      )}
      {activeTab === 'NOTES' && (
        <NoteList
          notes={notes}
          onAdd={openAddNote}
          onEdit={openEditNote}
          onRemove={deactivateNote}
        />
      )}

      {modal === 'EDIT_PATIENT' ? (
        <Modal title="Edit Patient Details" onClose={closeModal}>
          <form noValidate onSubmit={savePatient}>
            <PatientFields
              form={patientForm}
              errors={fieldErrors}
              update={updatePatientField}
              onPhotoError={(message) =>
                setFieldErrors((current) => ({ ...current, profilePhoto: message }))
              }
            />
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
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'APPOINTMENT' ? (
        <Modal title="Book Appointment" onClose={closeModal}>
          <form noValidate onSubmit={bookAppointment}>
            {patientContext}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <SearchSelect
                  label="Branch"
                  value={appointmentForm.branchId}
                  onChange={(nextValue) =>
                    setAppointmentForm((current) => ({ ...current, branchId: nextValue }))
                  }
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
                  value={appointmentForm.doctorId}
                  onChange={(nextValue) =>
                    setAppointmentForm((current) => ({ ...current, doctorId: nextValue }))
                  }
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
                    value={appointmentForm.appointmentDate}
                    onChange={(event) =>
                      setAppointmentForm((current) => ({
                        ...current,
                        appointmentDate: event.target.value,
                      }))
                    }
                  />
                  <FieldError message={fieldErrors.appointmentDate} />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Time <RequiredMark />
                  <input
                    className="mt-1 min-w-0 w-full rounded-md border border-slate-300 px-2 py-2 sm:px-3"
                    type="time"
                    value={appointmentForm.appointmentTime}
                    onChange={(event) =>
                      setAppointmentForm((current) => ({
                        ...current,
                        appointmentTime: event.target.value,
                      }))
                    }
                  />
                  <FieldError message={fieldErrors.appointmentTime} />
                </label>
              </div>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Reason for appointment"
                  value={appointmentForm.reason}
                  onChange={(event) =>
                    setAppointmentForm((current) => ({ ...current, reason: event.target.value }))
                  }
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
                Book
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'VISIT' ? (
        <Modal title="Start Visit" onClose={closeModal}>
          <form noValidate onSubmit={startVisit}>
            {patientContext}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2 text-sm font-medium text-slate-700">
                Visit type
                <SearchSelect
                  label="Visit type"
                  value={visitForm.visitType}
                  onChange={(nextValue) =>
                    setVisitForm((current) => ({
                      ...current,
                      visitType: nextValue as Visit['visitType'],
                    }))
                  }
                  options={['NEW_CONSULTATION', 'FOLLOW_UP']}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <SearchSelect
                  label="Branch"
                  value={visitForm.branchId}
                  onChange={(nextValue) =>
                    setVisitForm((current) => ({ ...current, branchId: nextValue }))
                  }
                  options={options.branches.map((item) => ({ value: item.id, label: item.name }))}
                  placeholder="Select branch"
                  required
                />
                <FieldError message={fieldErrors.branchId} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Doctor
                <SearchSelect
                  label="Doctor"
                  value={visitForm.doctorId}
                  onChange={(nextValue) =>
                    setVisitForm((current) => ({ ...current, doctorId: nextValue }))
                  }
                  options={[
                    { value: '', label: isDoctor ? 'Use current doctor' : 'Select doctor' },
                    ...options.doctors.map((item) => ({ value: item.id, label: item.name })),
                  ]}
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Main concern or reason for visit"
                  value={visitForm.reasonForVisit}
                  onChange={(event) =>
                    setVisitForm((current) => ({ ...current, reasonForVisit: event.target.value }))
                  }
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
                Start Visit
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'ALLERGY' ? (
        <Modal title={selectedAllergy ? 'Edit Allergy' : 'Add Allergy'} onClose={closeModal}>
          <form noValidate onSubmit={addAllergy}>
            <label className="block text-sm font-medium text-slate-700">
              Allergy <RequiredMark />
              <input
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                placeholder="Enter allergen name"
                value={allergyForm.customName}
                onChange={(event) =>
                  setAllergyForm((current) => ({ ...current, customName: event.target.value }))
                }
              />
              <FieldError message={fieldErrors.customName} />
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Type
              <SearchSelect
                label="Allergy type"
                value={allergyForm.type}
                onChange={(nextValue) =>
                  setAllergyForm((current) => ({
                    ...current,
                    type: nextValue as PatientAllergy['type'],
                  }))
                }
                options={['DRUG', 'FOOD', 'OTHER']}
              />
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Notes
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2"
                placeholder="Describe the reaction and severity"
                value={allergyForm.notes}
                onChange={(event) =>
                  setAllergyForm((current) => ({ ...current, notes: event.target.value }))
                }
              />
            </label>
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

      {modal === 'NOTE' ? (
        <Modal title={selectedNote ? 'Edit Patient Note' : 'Add Patient Note'} onClose={closeModal}>
          <form noValidate onSubmit={saveNote}>
            <label className="block text-sm font-medium text-slate-700">
              Note <RequiredMark />
              <textarea
                className="mt-1 min-h-32 w-full rounded-md border border-slate-300 px-3 py-2"
                placeholder="Add a note to the patient record"
                value={noteForm.note}
                onChange={(event) => setNoteForm({ note: event.target.value })}
              />
              <FieldError message={fieldErrors.note} />
            </label>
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
    </PullToRefresh>
  );
};

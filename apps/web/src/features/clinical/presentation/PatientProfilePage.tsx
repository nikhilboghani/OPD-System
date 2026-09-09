import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { FaExclamationCircle, FaPlus, FaUserEdit } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon, DeleteIcon, EditIcon, ViewIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { PhoneInput } from '@/shared/components/PhoneInput';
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
import { PatientPhotoField } from './PatientPhotoField';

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

type PatientTab =
  'OVERVIEW' | 'TIMELINE' | 'PRESCRIPTIONS' | 'DEMOGRAPHICS' | 'ALLERGIES' | 'NOTES';

const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();
const patientInitials = (patient: Patient) =>
  `${patient.firstName[0] ?? ''}${patient.lastName?.[0] ?? ''}`.toUpperCase() || 'PT';
const patientFormInitials = (form: { firstName: string; lastName: string }) =>
  `${form.firstName.trim().charAt(0)}${form.lastName.trim().charAt(0)}`.toUpperCase() || 'PT';

const formatDate = (date?: string) => {
  if (!date) {
    return '-';
  }

  return new Date(date).toLocaleDateString();
};

const DetailItem = ({ label, value }: { label: string; value?: string | number }) => (
  <div className="min-w-0">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-1 break-words text-sm font-semibold text-slate-900">{value || '-'}</p>
  </div>
);

const clinicalItemText = (
  items: Array<{ customText?: string; masterId?: string }> | undefined,
  settings: ClinicalSetting[] = [],
) =>
  items
    ?.map(
      (item) =>
        item.customText?.trim() ||
        settings.find((setting) => setting.id === item.masterId)?.name ||
        settings.find((setting) => setting.id === item.masterId)?.code ||
        (item.masterId ? 'Selected master' : ''),
    )
    .filter(Boolean)
    .join(', ') || '-';

const clinicalSummaryText = (
  items: Array<{ customText?: string; masterId?: string }> | undefined,
  settings: ClinicalSetting[] = [],
  emptyLabel: string,
) => {
  const text = clinicalItemText(items, settings);
  return text === '-' ? emptyLabel : text;
};

const medicineText = (visit?: Visit) =>
  visit?.medicines
    ?.map((item) => `${item.medicineName} ${item.strength ?? ''}`.trim())
    .filter(Boolean)
    .join(', ') || '-';

const medicineSummaryText = (visit?: Visit) => {
  const text = medicineText(visit);
  return text === '-' ? 'No medicines' : text;
};

export const PatientProfilePage = () => {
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
  const [activeTab, setActiveTab] = useState<PatientTab>('OVERVIEW');
  const [modal, setModal] = useState<
    'EDIT_PATIENT' | 'APPOINTMENT' | 'VISIT' | 'ALLERGY' | 'NOTE' | 'PREVIOUS_VISIT'
  >();
  const [selectedVisit, setSelectedVisit] = useState<Visit>();
  const [selectedAllergy, setSelectedAllergy] = useState<PatientAllergy>();
  const [selectedNote, setSelectedNote] = useState<PatientNote>();
  const [summaryVisitId, setSummaryVisitId] = useState<string>();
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

  const latestVisit = visits[0];
  const summaryVisit = visits.find((visit) => visit.id === summaryVisitId) ?? latestVisit;
  const primaryDiagnosis = useMemo(() => {
    const diagnosis =
      summaryVisit?.diagnoses?.find((item) => item.isPrimary) ?? summaryVisit?.diagnoses?.[0];
    return (
      diagnosis?.customText ??
      masterOptions.diagnoses.find((setting) => setting.id === diagnosis?.masterId)?.name ??
      '-'
    );
  }, [masterOptions.diagnoses, summaryVisit]);

  const closeModal = () => {
    setModal(undefined);
    setSelectedVisit(undefined);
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
  const tabItems: Array<{ key: PatientTab | 'BILLING'; label: string }> = [
    { key: 'OVERVIEW', label: 'Overview' },
    { key: 'TIMELINE', label: 'Timeline' },
    { key: 'PRESCRIPTIONS', label: 'Prescriptions' },
    { key: 'DEMOGRAPHICS', label: 'Demographics' },
    { key: 'ALLERGIES', label: 'Allergies' },
    { key: 'NOTES', label: 'Notes' },
    { key: 'BILLING', label: 'Billing' },
  ];

  return (
    <PullToRefresh className="pb-20 md:pb-0" onRefresh={load}>
      <div className="rounded-lg border border-slate-100 bg-white px-3 py-3 shadow-sm sm:px-4">
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 gap-3">
            <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-cyan-100 text-base font-bold text-teal-900">
              {patient.profilePhoto ? (
                <img
                  alt={patientName(patient)}
                  className="h-full w-full rounded-lg object-cover"
                  src={patient.profilePhoto}
                />
              ) : (
                patientInitials(patient)
              )}
            </div>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-base font-semibold text-slate-950 sm:text-lg">
                  {patientName(patient)}
                </h1>
                <span className="rounded-md bg-cyan-50 px-2 py-1 text-xs font-semibold tracking-wide text-teal-800">
                  {patient.patientNumber}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-700 sm:text-sm">
                <span>{patient.age ?? '-'} Years</span>
                <span className="text-slate-300">-</span>
                <span>{patient.gender}</span>
                <span className="text-slate-300">-</span>
                <span className="break-words">{patient.mobile}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold md:hidden">
                <span className="rounded-full bg-rose-50 px-3 py-1 text-rose-700">
                  Due: Rs. {billingSummary.due.toFixed(2)}
                </span>
                <span className="rounded-full bg-cyan-50 px-3 py-1 text-teal-800">
                  Credit: Rs. {billingSummary.credit.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold">
                {activeAllergies.length ? (
                  <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-rose-50 px-2 py-1.5 text-rose-700">
                    <FaExclamationCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="break-words">
                      {activeAllergies
                        .map((allergy) => allergy.customName ?? 'Selected allergy')
                        .join(', ')}
                    </span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="hidden flex-wrap items-center gap-2 md:flex lg:justify-end">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              <span className="rounded-md bg-rose-50 px-2.5 py-1.5 text-rose-700">
                Due: Rs. {billingSummary.due.toFixed(2)}
              </span>
              <span className="rounded-md bg-amber-50 px-2.5 py-1.5 text-amber-700">
                Credit: Rs. {billingSummary.credit.toFixed(2)}
              </span>
            </div>
            <button
              aria-label="Edit patient"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-700 hover:bg-slate-100"
              onClick={openEditPatient}
              title="Edit patient"
              type="button"
            >
              <FaUserEdit />
            </button>
            <button
              aria-label="Start visit"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800"
              onClick={() => setModal('VISIT')}
              title="Start visit"
              type="button"
            >
              <FaPlus /> Visit
            </button>
          </div>
        </div>
      </div>

      <nav className="app-tab-scroll -mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-2 text-sm font-semibold text-slate-600">
        {tabItems.map((tab) => (
          <button
            className={`h-9 shrink-0 rounded-full px-4 ${activeTab === tab.key ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-700'}`}
            key={tab.key}
            onClick={() =>
              tab.key === 'BILLING'
                ? navigate(`/app/patients/${patient.id}/billing`)
                : setActiveTab(tab.key)
            }
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'OVERVIEW' ? (
        <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]" id="overview">
          <div className="space-y-3">
            <div className="grid gap-3 2xl:grid-cols-[1.05fr_0.95fr]">
              <section
                className="order-2 rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm"
                id="demographics"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                  <h2 className="text-base font-semibold">Basic Details</h2>
                  <button
                    aria-label="Edit patient"
                    className="grid h-8 w-8 place-items-center rounded-md text-teal-700 hover:bg-teal-50"
                    onClick={openEditPatient}
                    title="Edit patient"
                    type="button"
                  >
                    <EditIcon />
                  </button>
                </div>
                <div className="grid gap-x-7 gap-y-2.5 pt-3 text-sm sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-2">
                  <DetailItem label="Patient Number" value={patient.patientNumber} />
                  <DetailItem label="Name" value={patientName(patient)} />
                  <DetailItem
                    label="Age / Gender"
                    value={`${patient.age ?? '-'} Years / ${patient.gender}`}
                  />
                  <DetailItem label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
                  <DetailItem label="Mobile" value={patient.mobile} />
                  <DetailItem label="Alternate Mobile" value={patient.alternateMobile} />
                  <DetailItem label="City" value={patient.city} />
                  <DetailItem label="Address" value={patient.address} />
                  <DetailItem label="Status" value={patient.isActive ? 'Active' : 'Inactive'} />
                </div>
              </section>

              <section
                className="order-1 rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm"
                id="summary"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                  <h2 className="text-base font-semibold">
                    Selected Visit
                    {summaryVisit ? (
                      <span className="ml-2 font-normal text-slate-500">
                        ({formatDate(summaryVisit.createdAt)})
                      </span>
                    ) : null}
                  </h2>
                  {summaryVisit ? (
                    <button
                      aria-label="Open visit"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-teal-700 px-2.5 text-xs font-semibold text-white hover:bg-teal-800"
                      onClick={() => navigate(`/app/visits/${summaryVisit.id}`)}
                      title="Open visit"
                      type="button"
                    >
                      <ViewIcon /> Open
                    </button>
                  ) : null}
                </div>
                {summaryVisit ? (
                  <div className="grid gap-2 pt-3 text-sm">
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <p className="text-xs font-semibold text-slate-500">Diagnosis</p>
                      <p className="mt-1 break-words font-semibold text-slate-900">
                        {primaryDiagnosis === '-' ? 'No diagnosis recorded' : primaryDiagnosis}
                      </p>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-500">Complaints</p>
                        <p className="mt-1 break-words font-medium text-slate-900">
                          {clinicalSummaryText(
                            summaryVisit.complaints,
                            masterOptions.complaints,
                            'No complaints',
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-500">Treatment</p>
                        <p className="mt-1 break-words font-medium text-slate-900">
                          {clinicalSummaryText(
                            summaryVisit.treatments,
                            masterOptions.treatments,
                            'No treatment',
                          )}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-500">Prescription</p>
                        <p className="mt-1 break-words font-medium text-slate-900">
                          {medicineSummaryText(summaryVisit)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-500">Follow-Up</p>
                        <p className="mt-1 font-medium text-slate-900">
                          {summaryVisit.followUp?.followUpDate
                            ? formatDate(summaryVisit.followUp.followUpDate)
                            : 'Not planned'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 text-sm text-slate-500">
                    Start a visit to create this patient&apos;s clinical summary.
                  </div>
                )}
              </section>
            </div>

            <section className="hidden rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm md:block">
              <h2 className="text-base font-semibold">Quick Actions</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100"
                  onClick={() => setModal('VISIT')}
                  type="button"
                >
                  <FaPlus /> Visit
                </button>
                <button
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  onClick={openEditPatient}
                  type="button"
                >
                  <FaUserEdit /> Edit
                </button>
                <button
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  onClick={openAddAllergy}
                  type="button"
                >
                  <AddIcon /> Allergy
                </button>
              </div>
            </section>
          </div>

          <aside className="grid gap-3 sm:grid-cols-2 xl:block xl:space-y-3">
            <section
              className="rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm"
              id="allergies"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">Active Allergies</h2>
                <button
                  aria-label="Add allergy"
                  className="grid h-8 w-8 place-items-center rounded-md text-teal-700 hover:bg-teal-50"
                  onClick={openAddAllergy}
                  title="Add allergy"
                  type="button"
                >
                  <AddIcon />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {activeAllergies.length ? (
                  activeAllergies.map((allergy) => (
                    <span
                      className="inline-flex items-center gap-2 rounded-md bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700"
                      key={allergy.id}
                    >
                      <FaExclamationCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {allergy.customName ?? allergy.allergyMasterId}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No active allergies recorded.</p>
                )}
              </div>
            </section>

            <section
              className="rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm sm:col-span-2 xl:col-span-1"
              id="previous-visits"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold">Recent Visits</h2>
                <span className="text-xs font-semibold text-slate-500">{visits.length} total</span>
              </div>
              <div className="mt-3 grid gap-2">
                {visits.slice(0, 6).map((visit) => {
                  const isSelected = summaryVisit?.id === visit.id;

                  return (
                    <article
                      className={`rounded-lg border px-3 py-2 ${isSelected ? 'border-teal-200 bg-teal-50' : 'border-slate-100 bg-white'}`}
                      key={visit.id}
                    >
                      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0 text-xs font-semibold text-slate-500">
                              {formatDate(visit.createdAt)}
                            </span>
                            <span className="min-w-0 truncate text-sm font-semibold text-slate-900">
                              {clinicalSummaryText(
                                visit.diagnoses,
                                masterOptions.diagnoses,
                                'No diagnosis',
                              )}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-xs text-slate-500">
                            {visit.visitNumber} - {visit.visitType}
                          </p>
                        </div>
                        {isSelected ? (
                          <span className="rounded-md bg-teal-700 px-2 py-1 text-xs font-semibold text-white">
                            Previewing
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button
                          className={`h-8 rounded-md text-xs font-semibold ${isSelected ? 'bg-white text-teal-800 ring-1 ring-teal-200' : 'bg-slate-100 text-slate-700'}`}
                          onClick={() => setSummaryVisitId(visit.id)}
                          type="button"
                        >
                          Preview
                        </button>
                        <button
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-teal-700 text-xs font-semibold text-white"
                          onClick={() => navigate(`/app/visits/${visit.id}`)}
                          type="button"
                        >
                          <ViewIcon /> Open
                        </button>
                      </div>
                    </article>
                  );
                })}
                {!visits.length ? (
                  <p className="py-3 text-sm text-slate-500">No visits yet.</p>
                ) : null}
              </div>
            </section>
          </aside>
        </div>
      ) : null}

      {activeTab === 'TIMELINE' ? (
        <section className="mt-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
          <div className="grid gap-3 md:hidden">
            {completedVisits.map((visit) => (
              <article
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                key={visit.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-teal-700">
                      {formatDate(visit.createdAt)}
                    </p>
                    <h3 className="mt-1 break-words text-base font-semibold text-slate-950">
                      {visit.visitNumber}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">{visit.visitType}</p>
                  </div>
                  <button
                    className="shrink-0 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => navigate(`/app/visits/${visit.id}`)}
                    type="button"
                  >
                    Open
                  </button>
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Complaints</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {clinicalItemText(visit.complaints, masterOptions.complaints)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Diagnosis</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Prescription</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {medicineText(visit)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Follow-Up</dt>
                    <dd className="font-medium text-slate-900">
                      {visit.followUp?.followUpDate ? formatDate(visit.followUp.followUpDate) : '-'}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
            {!completedVisits.length ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No completed clinical visits yet.
              </p>
            ) : null}
          </div>

          <div className="hidden overflow-x-auto border-y border-slate-200 md:block">
            <table className="w-full min-w-[980px] table-fixed text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="w-28 px-3 py-2.5">Date</th>
                  <th className="w-28 px-3 py-2.5">Visit</th>
                  <th className="px-3 py-2.5">Complaints</th>
                  <th className="px-3 py-2.5">Diagnosis</th>
                  <th className="px-3 py-2.5">Treatment</th>
                  <th className="px-3 py-2.5">Prescription</th>
                  <th className="w-28 px-3 py-2.5">Follow-Up</th>
                  <th className="w-28 px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {completedVisits.map((visit) => (
                  <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={visit.id}>
                    <td className="align-top px-3 py-3">{formatDate(visit.createdAt)}</td>
                    <td className="break-words align-top px-3 py-3 font-semibold">
                      {visit.visitNumber}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {clinicalItemText(visit.complaints, masterOptions.complaints)}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {clinicalItemText(visit.treatments, masterOptions.treatments)}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {medicineText(visit)}
                    </td>
                    <td className="align-top px-3 py-3">
                      {visit.followUp?.followUpDate ? formatDate(visit.followUp.followUpDate) : '-'}
                    </td>
                    <td className="align-top px-3 py-3">
                      <button
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                        onClick={() => navigate(`/app/visits/${visit.id}`)}
                        type="button"
                      >
                        <ViewIcon /> Open
                      </button>
                    </td>
                  </tr>
                ))}
                {!completedVisits.length ? (
                  <tr>
                    <td className="p-5 text-center text-sm text-slate-500" colSpan={8}>
                      No completed clinical visits yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeTab === 'PRESCRIPTIONS' ? (
        <section className="mt-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold">Prescription History</h2>
              <p className="mt-1 text-sm text-slate-500">
                View-only prescription records grouped by patient visit.
              </p>
            </div>
            <span className="rounded-md bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
              {prescriptionVisits.length} record{prescriptionVisits.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="mt-3 grid gap-3 md:hidden">
            {prescriptionVisits.map((visit) => (
              <article
                className="rounded-md border border-slate-200 bg-slate-50 p-4"
                key={visit.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-teal-700">
                      {formatDate(visit.createdAt)}
                    </p>
                    <h3 className="mt-1 break-words text-base font-semibold text-slate-950">
                      {visit.visitNumber}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {visit.visitType} - {visit.status}
                    </p>
                  </div>
                  <button
                    className="shrink-0 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white"
                    onClick={() => navigate(`/app/visits/${visit.id}/prescription`)}
                    type="button"
                  >
                    View
                  </button>
                </div>
                <dl className="mt-3 grid gap-2 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Diagnosis</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Medicines</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {medicineText(visit)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">Advice</dt>
                    <dd className="break-words font-medium text-slate-900">
                      {clinicalItemText(visit.advice, masterOptions.advice)}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
            {!prescriptionVisits.length ? (
              <p className="rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No prescription records yet.
              </p>
            ) : null}
          </div>

          <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
            <table className="w-full min-w-[920px] table-fixed text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="w-28 px-3 py-2.5">Date</th>
                  <th className="w-32 px-3 py-2.5">Visit</th>
                  <th className="px-3 py-2.5">Diagnosis</th>
                  <th className="px-3 py-2.5">Medicines</th>
                  <th className="px-3 py-2.5">Advice</th>
                  <th className="w-28 px-3 py-2.5">Status</th>
                  <th className="w-28 px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {prescriptionVisits.map((visit) => (
                  <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={visit.id}>
                    <td className="align-top px-3 py-3">{formatDate(visit.createdAt)}</td>
                    <td className="break-words align-top px-3 py-3 font-semibold">
                      {visit.visitNumber}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {medicineText(visit)}
                    </td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">
                      {clinicalItemText(visit.advice, masterOptions.advice)}
                    </td>
                    <td className="align-top px-3 py-3">{visit.status}</td>
                    <td className="align-top px-3 py-3">
                      <button
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50"
                        onClick={() => navigate(`/app/visits/${visit.id}/prescription`)}
                        type="button"
                      >
                        <ViewIcon /> View
                      </button>
                    </td>
                  </tr>
                ))}
                {!prescriptionVisits.length ? (
                  <tr>
                    <td className="p-5 text-center text-sm text-slate-500" colSpan={7}>
                      No prescription records yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeTab === 'DEMOGRAPHICS' ? (
        <section className="mt-3 rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
            <h2 className="text-base font-semibold">Demographics</h2>
            <button
              className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50"
              onClick={openEditPatient}
              type="button"
            >
              <EditIcon /> Edit
            </button>
          </div>
          <div className="grid gap-x-8 gap-y-3 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <DetailItem label="Patient Number" value={patient.patientNumber} />
            <DetailItem label="Name" value={patientName(patient)} />
            <DetailItem label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
            <DetailItem
              label="Age / Gender"
              value={`${patient.age ?? '-'} Years / ${patient.gender}`}
            />
            <DetailItem label="Mobile" value={patient.mobile} />
            <DetailItem label="Alternate Mobile" value={patient.alternateMobile} />
            <DetailItem label="Email" value={patient.email} />
            <DetailItem label="Blood Group" value={patient.bloodGroup} />
            <DetailItem label="Occupation" value={patient.occupation} />
            <DetailItem label="Locality" value={patient.locality} />
            <DetailItem label="City" value={patient.city} />
            <DetailItem label="State" value={patient.state} />
            <DetailItem label="Pincode" value={patient.pincode} />
            <DetailItem label="Referred By" value={patient.referredBy} />
            <DetailItem label="Emergency Contact" value={patient.emergencyContactName} />
            <DetailItem label="Emergency Phone" value={patient.emergencyContactPhone} />
            <DetailItem label="Address" value={patient.address} />
          </div>
        </section>
      ) : null}

      {activeTab === 'ALLERGIES' ? (
        <section className="mt-3 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Patient-Level Allergies</h2>
            <button
              className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800"
              onClick={openAddAllergy}
              type="button"
            >
              <AddIcon /> Add Allergy
            </button>
          </div>
          <div className="mt-4 grid gap-3 md:hidden">
            {allergies.map((allergy) => (
              <article
                className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                key={allergy.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-semibold text-slate-950">
                      {allergy.customName ?? allergy.allergyMasterId}
                    </h3>
                    <p className="mt-1 text-sm text-slate-500">
                      {allergy.type} - {allergy.isActive ? 'Active' : 'Inactive'}
                    </p>
                    <p className="mt-2 break-words text-sm text-slate-700">
                      {allergy.notes ?? '-'}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Added {formatDate(allergy.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      aria-label="Edit allergy"
                      className="grid h-9 w-9 place-items-center rounded-md text-teal-700 hover:bg-teal-50"
                      onClick={() => openEditAllergy(allergy)}
                      type="button"
                    >
                      <EditIcon />
                    </button>
                    {allergy.isActive ? (
                      <button
                        aria-label="Deactivate allergy"
                        className="grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50"
                        onClick={() => void deactivateAllergy(allergy)}
                        type="button"
                      >
                        <DeleteIcon />
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
            {!allergies.length ? (
              <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                No allergies recorded.
              </p>
            ) : null}
          </div>

          <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Allergy</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Reaction / Notes</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Date Added</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allergies.map((allergy) => (
                  <tr className="border-t border-slate-100" key={allergy.id}>
                    <td className="px-3 py-2.5 font-semibold">
                      {allergy.customName ?? allergy.allergyMasterId}
                    </td>
                    <td className="px-3 py-2.5">{allergy.type}</td>
                    <td className="px-3 py-2.5">{allergy.notes ?? '-'}</td>
                    <td className="px-3 py-2.5">{allergy.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-2.5">{formatDate(allergy.createdAt)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1.5">
                        <button
                          aria-label="Edit allergy"
                          className="grid h-9 w-9 place-items-center rounded-md text-teal-700 hover:bg-teal-50 sm:h-8 sm:w-8"
                          onClick={() => openEditAllergy(allergy)}
                          type="button"
                        >
                          <EditIcon />
                        </button>
                        {allergy.isActive ? (
                          <button
                            aria-label="Deactivate allergy"
                            className="grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50 sm:h-8 sm:w-8"
                            onClick={() => void deactivateAllergy(allergy)}
                            type="button"
                          >
                            <DeleteIcon />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
                {!allergies.length ? (
                  <tr>
                    <td className="p-5 text-center text-sm text-slate-500" colSpan={6}>
                      No allergies recorded.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeTab === 'NOTES' ? (
        <section className="mt-3 rounded-xl border border-slate-100 bg-white px-4 py-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Patient Notes</h2>
            <button
              aria-label="Add note"
              className="grid h-9 w-9 place-items-center rounded-md bg-teal-700 text-white hover:bg-teal-800"
              onClick={openAddNote}
              title="Add note"
              type="button"
            >
              <AddIcon />
            </button>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {notes.map((note) => (
              <article className="py-3" key={note.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {formatDate(note.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{note.note}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Author: {note.authorName ?? note.createdBy}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      aria-label="Edit note"
                      className="grid h-9 w-9 place-items-center rounded-md text-teal-700 hover:bg-teal-50 sm:h-8 sm:w-8"
                      onClick={() => openEditNote(note)}
                      type="button"
                    >
                      <EditIcon />
                    </button>
                    <button
                      aria-label="Delete note"
                      className="grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50 sm:h-8 sm:w-8"
                      onClick={() => void deactivateNote(note)}
                      type="button"
                    >
                      <DeleteIcon />
                    </button>
                  </div>
                </div>
              </article>
            ))}
            {!notes.length ? (
              <p className="py-5 text-center text-sm text-slate-500">No patient-level notes yet.</p>
            ) : null}
          </div>
        </section>
      ) : null}

      {modal === 'EDIT_PATIENT' ? (
        <Modal title="Edit Patient Details" onClose={closeModal}>
          <form noValidate onSubmit={savePatient}>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="lg:col-span-2">
                <PatientPhotoField
                  initials={patientFormInitials(patientForm)}
                  name={`${patientForm.firstName} ${patientForm.lastName}`.trim() || 'Patient'}
                  onChange={(value) => updatePatientField('profilePhoto', value)}
                  onError={(message) =>
                    setFieldErrors((current) => ({ ...current, profilePhoto: message }))
                  }
                  value={patientForm.profilePhoto}
                />
                <FieldError message={fieldErrors.profilePhoto} />
              </div>
              <label className="text-sm font-medium text-slate-700">
                First Name <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.firstName}
                  onChange={(event) => updatePatientField('firstName', event.target.value)}
                />
                <FieldError message={fieldErrors.firstName} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Last Name
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.lastName}
                  onChange={(event) => updatePatientField('lastName', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Mobile <RequiredMark />
                <div className="mt-1">
                  <PhoneInput
                    value={patientForm.mobile}
                    onChange={(value) => updatePatientField('mobile', value)}
                  />
                </div>
                <FieldError message={fieldErrors.mobile} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Alternate Mobile
                <div className="mt-1">
                  <PhoneInput
                    value={patientForm.alternateMobile}
                    onChange={(value) => updatePatientField('alternateMobile', value)}
                  />
                </div>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Email
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.email}
                  onChange={(event) => updatePatientField('email', event.target.value)}
                />
                <FieldError message={fieldErrors.email} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Gender <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.gender}
                  onChange={(event) => updatePatientField('gender', event.target.value)}
                >
                  <option>MALE</option>
                  <option>FEMALE</option>
                  <option>OTHER</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Age
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  max="130"
                  min="0"
                  type="number"
                  value={patientForm.age ?? ''}
                  onChange={(event) =>
                    updatePatientField(
                      'age',
                      event.target.value ? Number(event.target.value) : undefined,
                    )
                  }
                />
                <FieldError message={fieldErrors.age} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Date of Birth
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  type="date"
                  value={patientForm.dateOfBirth}
                  onChange={(event) => updatePatientField('dateOfBirth', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Blood Group
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.bloodGroup}
                  onChange={(event) => updatePatientField('bloodGroup', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Occupation
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.occupation}
                  onChange={(event) => updatePatientField('occupation', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Locality
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.locality}
                  onChange={(event) => updatePatientField('locality', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                City
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.city}
                  onChange={(event) => updatePatientField('city', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                State
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.state}
                  onChange={(event) => updatePatientField('state', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Pincode
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.pincode}
                  onChange={(event) => updatePatientField('pincode', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Referred By
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.referredBy}
                  onChange={(event) => updatePatientField('referredBy', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency Contact Name
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.emergencyContactName}
                  onChange={(event) =>
                    updatePatientField('emergencyContactName', event.target.value)
                  }
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Emergency Contact Phone
                <div className="mt-1">
                  <PhoneInput
                    value={patientForm.emergencyContactPhone}
                    onChange={(value) => updatePatientField('emergencyContactPhone', value)}
                  />
                </div>
              </label>
              <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                Address
                <textarea
                  className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={patientForm.address}
                  onChange={(event) => updatePatientField('address', event.target.value)}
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
                Save Changes
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'APPOINTMENT' ? (
        <Modal title="Book Appointment" onClose={closeModal}>
          <form noValidate onSubmit={bookAppointment}>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={appointmentForm.branchId}
                  onChange={(event) =>
                    setAppointmentForm((current) => ({ ...current, branchId: event.target.value }))
                  }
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
                  value={appointmentForm.doctorId}
                  onChange={(event) =>
                    setAppointmentForm((current) => ({ ...current, doctorId: event.target.value }))
                  }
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
              <label className="text-sm font-medium text-slate-700">
                Date <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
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
              <label className="text-sm font-medium text-slate-700">
                Time <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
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
              <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={appointmentForm.reason}
                  onChange={(event) =>
                    setAppointmentForm((current) => ({ ...current, reason: event.target.value }))
                  }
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
                Book
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'VISIT' ? (
        <Modal title="Start Visit" onClose={closeModal}>
          <form noValidate onSubmit={startVisit}>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Branch <RequiredMark />
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={visitForm.branchId}
                  onChange={(event) =>
                    setVisitForm((current) => ({ ...current, branchId: event.target.value }))
                  }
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
                Doctor
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={visitForm.doctorId}
                  onChange={(event) =>
                    setVisitForm((current) => ({ ...current, doctorId: event.target.value }))
                  }
                >
                  <option value="">Use current doctor / select if admin</option>
                  {options.doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">
                Visit Type
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={visitForm.visitType}
                  onChange={(event) =>
                    setVisitForm((current) => ({
                      ...current,
                      visitType: event.target.value as Visit['visitType'],
                    }))
                  }
                >
                  <option>NEW_CONSULTATION</option>
                  <option>FOLLOW_UP</option>
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                Reason
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={visitForm.reasonForVisit}
                  onChange={(event) =>
                    setVisitForm((current) => ({ ...current, reasonForVisit: event.target.value }))
                  }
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
                value={allergyForm.customName}
                onChange={(event) =>
                  setAllergyForm((current) => ({ ...current, customName: event.target.value }))
                }
              />
              <FieldError message={fieldErrors.customName} />
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Type
              <select
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                value={allergyForm.type}
                onChange={(event) =>
                  setAllergyForm((current) => ({
                    ...current,
                    type: event.target.value as PatientAllergy['type'],
                  }))
                }
              >
                <option>DRUG</option>
                <option>FOOD</option>
                <option>OTHER</option>
              </select>
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Notes
              <textarea
                className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2"
                value={allergyForm.notes}
                onChange={(event) =>
                  setAllergyForm((current) => ({ ...current, notes: event.target.value }))
                }
              />
            </label>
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

      {modal === 'NOTE' ? (
        <Modal title={selectedNote ? 'Edit Patient Note' : 'Add Patient Note'} onClose={closeModal}>
          <form noValidate onSubmit={saveNote}>
            <label className="block text-sm font-medium text-slate-700">
              Note <RequiredMark />
              <textarea
                className="mt-1 min-h-32 w-full rounded-md border border-slate-300 px-3 py-2"
                value={noteForm.note}
                onChange={(event) => setNoteForm({ note: event.target.value })}
              />
              <FieldError message={fieldErrors.note} />
            </label>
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

      {modal === 'PREVIOUS_VISIT' && selectedVisit ? (
        <Modal title={`Visit ${selectedVisit.visitNumber}`} onClose={closeModal}>
          <div className="space-y-4 text-sm">
            <p>
              <span className="font-semibold">Status:</span> {selectedVisit.status}
            </p>
            <p>
              <span className="font-semibold">History:</span> {selectedVisit.historyNotes ?? '-'}
            </p>
            <p>
              <span className="font-semibold">Prescription:</span>{' '}
              {selectedVisit.medicines
                ?.map((item) => `${item.medicineName} ${item.frequencyText}`)
                .join(', ') || '-'}
            </p>
            <button
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold"
              onClick={() => navigate(`/app/visits/${selectedVisit.id}`)}
              type="button"
            >
              <ViewIcon /> Open
            </button>
          </div>
        </Modal>
      ) : null}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.55rem+env(safe-area-inset-bottom))] z-30 px-3 md:hidden">
        <div className="pointer-events-auto mx-auto grid max-w-md grid-cols-3 gap-1 rounded-md border border-slate-200 bg-white/95 p-1 shadow-[0_6px_18px_rgba(15,23,42,0.12)] backdrop-blur">
          <button
            aria-label="Edit patient"
            className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            onClick={openEditPatient}
            title="Edit patient"
            type="button"
          >
            <FaUserEdit className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">Edit</span>
          </button>
          <button
            aria-label="Add allergy"
            className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md px-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            onClick={openAddAllergy}
            title="Add allergy"
            type="button"
          >
            <FaExclamationCircle className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">Allergy</span>
          </button>
          <button
            aria-label="Start visit"
            className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-md bg-teal-700 px-1.5 text-xs font-semibold text-white shadow-sm"
            onClick={() => setModal('VISIT')}
            title="Start visit"
            type="button"
          >
            <FaPlus className="h-4 w-4" aria-hidden="true" />
            <span className="truncate">Visit</span>
          </button>
        </div>
      </div>
    </PullToRefresh>
  );
};

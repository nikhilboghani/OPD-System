import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { FaCamera, FaExclamationCircle, FaMapMarkerAlt, FaPlus, FaUserEdit } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon, DeleteIcon, EditIcon, ViewIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Modal } from '@/shared/components/Modal';
import { PhoneInput } from '@/shared/components/PhoneInput';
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
    mobile: z.string().trim().regex(/^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/, 'Enter a valid phone number with country code'),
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

type PatientTab = 'OVERVIEW' | 'TIMELINE' | 'DEMOGRAPHICS' | 'ALLERGIES' | 'NOTES';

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

const clinicalItemText = (items: Array<{ customText?: string; masterId?: string }> | undefined, settings: ClinicalSetting[] = []) =>
  items
    ?.map((item) => item.customText?.trim() || settings.find((setting) => setting.id === item.masterId)?.name || settings.find((setting) => setting.id === item.masterId)?.code || (item.masterId ? 'Selected master' : ''))
    .filter(Boolean)
    .join(', ') || '-';

const medicineText = (visit?: Visit) =>
  visit?.medicines?.map((item) => `${item.medicineName} ${item.strength ?? ''}`.trim()).filter(Boolean).join(', ') || '-';

export const PatientProfilePage = () => {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient>();
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [notes, setNotes] = useState<PatientNote[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [billingSummary, setBillingSummary] = useState<BillingSummary>({ total: 0, paid: 0, due: 0, credit: 0 });
  const [options, setOptions] = useState<AppointmentOptions>({ branches: [], doctors: [], patients: [] });
  const [masters, setMasters] = useState<Record<string, ClinicalSetting[]>>({});
  const [activeTab, setActiveTab] = useState<PatientTab>('OVERVIEW');
  const [modal, setModal] = useState<'EDIT_PATIENT' | 'APPOINTMENT' | 'VISIT' | 'ALLERGY' | 'NOTE' | 'PREVIOUS_VISIT'>();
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
  const [appointmentForm, setAppointmentForm] = useState({ branchId: '', doctorId: '', appointmentDate: '', appointmentTime: '', reason: '', notes: '' });
  const [visitForm, setVisitForm] = useState({ branchId: '', doctorId: '', visitType: 'NEW_CONSULTATION' as Visit['visitType'], reasonForVisit: '' });
  const [allergyForm, setAllergyForm] = useState({ customName: '', type: 'DRUG' as PatientAllergy['type'], notes: '' });
  const [noteForm, setNoteForm] = useState({ note: '' });
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    if (!patientId) {
      return;
    }

    try {
      const [profileResponse, visitsResponse, billingResponse, optionsResponse, complaints, diagnoses, treatments, advice] = await Promise.all([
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
    const diagnosis = summaryVisit?.diagnoses?.find((item) => item.isPrimary) ?? summaryVisit?.diagnoses?.[0];
    return diagnosis?.customText ?? masterOptions.diagnoses.find((setting) => setting.id === diagnosis?.masterId)?.name ?? '-';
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

  const updatePatientField = (field: keyof typeof patientForm, value: string | number | undefined) => {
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
      await patientsApi.update(patientId, {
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
        profilePhoto: patientForm.profilePhoto === '' ? '' : patientForm.profilePhoto?.trim() || undefined,
      });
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
        await patientsApi.updateAllergy(patientId, selectedAllergy.id, allergyForm);
        showSuccess('Allergy updated successfully');
      } else {
        await patientsApi.addAllergy(patientId, allergyForm);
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
    setAllergyForm({ customName: allergy.customName ?? '', type: allergy.type, notes: allergy.notes ?? '' });
    setFieldErrors({});
    setModal('ALLERGY');
  };

  const deactivateAllergy = async (allergy: PatientAllergy) => {
    if (!patientId) {
      return;
    }

    try {
      await patientsApi.updateAllergy(patientId, allergy.id, { isActive: false });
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
        await patientsApi.updateNote(patientId, selectedNote.id, { note: noteForm.note.trim() });
        showSuccess('Note updated successfully');
      } else {
        await patientsApi.addNote(patientId, { note: noteForm.note.trim() });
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
      await patientsApi.updateNote(patientId, note.id, { isActive: false });
      showSuccess('Note removed successfully');
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to remove note.'));
    }
  };

  if (!patient) {
    return <p className="text-sm text-slate-500">Loading patient profile...</p>;
  }

  const activeAllergies = allergies.filter((allergy) => allergy.isActive);
  const completedVisits = visits.filter((visit) => visit.status === 'COMPLETED');
  const tabItems: Array<{ key: PatientTab | 'BILLING'; label: string }> = [
    { key: 'OVERVIEW', label: 'Overview' },
    { key: 'TIMELINE', label: 'Clinical Timeline' },
    { key: 'DEMOGRAPHICS', label: 'Demographics' },
    { key: 'ALLERGIES', label: 'Allergies' },
    { key: 'NOTES', label: 'Notes' },
    { key: 'BILLING', label: 'Billing' },
  ];

  return (
    <section>
      <div className="border border-teal-100 bg-teal-50/40 px-4 py-3">
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 gap-3">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-slate-100 text-lg font-semibold text-teal-800 sm:h-16 sm:w-16 sm:text-xl">
              {patient.profilePhoto ? <img alt={patientName(patient)} className="h-full w-full rounded-full object-cover" src={patient.profilePhoto} /> : patientInitials(patient)}
              <button
                aria-label="Edit patient photo"
                className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-teal-700 text-white shadow-sm ring-2 ring-white hover:bg-teal-800"
                onClick={openEditPatient}
                type="button"
              >
                <FaCamera className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-lg font-semibold text-slate-950 sm:text-xl">{patientName(patient)}</h1>
                <span className="rounded-md bg-teal-50 px-2.5 py-1 text-sm font-semibold text-teal-800">{patient.patientNumber}</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-slate-600">
                <span>{patient.age ?? '-'} Years</span>
                <span className="text-slate-300">|</span>
                <span>{patient.gender}</span>
                <span className="text-slate-300">|</span>
                <span className="break-words">{patient.mobile}</span>
                <span className="inline-flex min-w-0 items-center gap-1"><span className="text-slate-300">|</span><FaMapMarkerAlt className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" /><span className="break-words">{patient.address ?? patient.city ?? 'Address not provided'}</span></span>
              </div>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold">
                {activeAllergies.length ? <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-rose-50 px-2 py-1.5 text-rose-700"><FaExclamationCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="break-words">{activeAllergies.map((allergy) => allergy.customName ?? 'Selected allergy').join(', ')}</span></span> : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                <span className="rounded-md bg-rose-50 px-2.5 py-1.5 text-rose-700">Due: Rs. {billingSummary.due.toFixed(2)}</span>
                <span className="rounded-md bg-amber-50 px-2.5 py-1.5 text-amber-700">Credit: Rs. {billingSummary.credit.toFixed(2)}</span>
              </div>
              <button aria-label="Edit patient" className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-700 hover:bg-slate-100" onClick={openEditPatient} title="Edit patient" type="button"><FaUserEdit /></button>
              <button className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800" onClick={() => setModal('VISIT')} type="button"><FaPlus /> New O/E/T</button>
          </div>
        </div>
      </div>

      <nav className="mt-2 flex gap-5 overflow-x-auto border-b border-slate-200 text-sm font-semibold text-slate-600">
        {tabItems.map((tab) => (
          <button
            className={`shrink-0 border-b-2 px-1 pb-2 pt-1 ${activeTab === tab.key ? 'border-teal-700 text-teal-800' : 'border-transparent hover:border-teal-600 hover:text-teal-700'}`}
            key={tab.key}
            onClick={() => tab.key === 'BILLING' ? navigate(`/app/patients/${patient.id}/billing`) : setActiveTab(tab.key)}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'OVERVIEW' ? <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_22rem]" id="overview">
        <div className="space-y-3">
          <div className="grid gap-3 2xl:grid-cols-[1.05fr_0.95fr]">
            <section className="bg-white px-4 py-3" id="demographics">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                <h2 className="text-base font-semibold">Basic Details</h2>
                <button className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={openEditPatient} type="button"><EditIcon /> Edit</button>
              </div>
              <div className="grid gap-x-7 gap-y-2.5 pt-3 text-sm sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-2">
                <DetailItem label="Patient Number" value={patient.patientNumber} />
                <DetailItem label="Name" value={patientName(patient)} />
                <DetailItem label="Age / Gender" value={`${patient.age ?? '-'} Years / ${patient.gender}`} />
                <DetailItem label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
                <DetailItem label="Mobile" value={patient.mobile} />
                <DetailItem label="Alternate Mobile" value={patient.alternateMobile} />
                <DetailItem label="City" value={patient.city} />
                <DetailItem label="Address" value={patient.address} />
                <DetailItem label="Status" value={patient.isActive ? 'Active' : 'Inactive'} />
              </div>
            </section>

            <section className="bg-white px-4 py-3" id="summary">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
                <h2 className="text-base font-semibold">
                  Visit Summary
                  {summaryVisit ? <span className="ml-2 font-normal text-slate-500">({formatDate(summaryVisit.createdAt)})</span> : null}
                </h2>
                {summaryVisit ? (
                  <button className="rounded-md px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={() => navigate(`/app/visits/${summaryVisit.id}`)} type="button">View Full Visit</button>
                ) : null}
              </div>
              <div className="grid gap-y-2 pt-3 text-sm sm:grid-cols-[7rem_1fr]">
                <p className="text-slate-500">Diagnosis</p>
                <p className="font-semibold text-slate-900">{primaryDiagnosis}</p>
                <p className="text-slate-500">Complaints</p>
                <p className="font-semibold text-slate-900">{clinicalItemText(summaryVisit?.complaints, masterOptions.complaints)}</p>
                <p className="text-slate-500">Treatment</p>
                <p className="font-semibold text-slate-900">{clinicalItemText(summaryVisit?.treatments, masterOptions.treatments)}</p>
                <p className="text-slate-500">Prescription</p>
                <p className="font-semibold text-slate-900">{medicineText(summaryVisit)}</p>
                <p className="text-slate-500">Advice</p>
                <p className="font-semibold text-slate-900">{clinicalItemText(summaryVisit?.advice, masterOptions.advice)}</p>
                <p className="text-slate-500">Follow-Up</p>
                <p className="font-semibold text-slate-900">{summaryVisit?.followUp?.followUpDate ? formatDate(summaryVisit.followUp.followUpDate) : '-'}</p>
              </div>
            </section>
          </div>

          <section className="bg-white px-4 py-3">
            <h2 className="text-base font-semibold">Quick Actions</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-teal-50 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-100" onClick={() => setModal('VISIT')} type="button"><FaPlus /> New O/E/T</button>
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50" onClick={openEditPatient} type="button"><FaUserEdit /> Edit Patient</button>
              <button className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50" onClick={openAddAllergy} type="button"><AddIcon /> Add Allergy</button>
            </div>
          </section>
        </div>

        <aside className="grid gap-3 sm:grid-cols-2 xl:block xl:space-y-3">
          <section className="bg-white px-4 py-3" id="allergies">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Active Allergies</h2>
              <button className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={openAddAllergy} type="button"><AddIcon /> Add</button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {activeAllergies.length ? activeAllergies.map((allergy) => (
                <span className="inline-flex items-center gap-2 rounded-md bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700" key={allergy.id}>
                  <FaExclamationCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {allergy.customName ?? allergy.allergyMasterId}
                </span>
              )) : <p className="text-sm text-slate-500">No active allergies recorded.</p>}
            </div>
          </section>

          <section className="bg-white px-4 py-3 sm:col-span-2 xl:col-span-1" id="previous-visits">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Recent Visits</h2>
              <span className="text-xs font-semibold text-slate-500">{visits.length} total</span>
            </div>
            <div className="mt-3 divide-y divide-slate-100">
              {visits.slice(0, 6).map((visit) => (
                <button className={`grid w-full grid-cols-[5.5rem_1fr_auto] items-center gap-3 px-2 py-2 text-left text-sm hover:bg-slate-50 ${summaryVisit?.id === visit.id ? 'bg-teal-50 text-teal-900' : ''}`} key={visit.id} onClick={() => setSummaryVisitId(visit.id)} type="button">
                  <span className="text-slate-500">{formatDate(visit.createdAt)}</span>
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-slate-900">{clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}</span>
                    <span className="block break-words text-xs text-slate-500">{visit.visitType}</span>
                  </span>
                  <ViewIcon />
                </button>
              ))}
              {!visits.length ? <p className="py-3 text-sm text-slate-500">No visits yet.</p> : null}
            </div>
          </section>
        </aside>
      </div> : null}

      {activeTab === 'TIMELINE' ? (
        <section className="mt-3 bg-white p-3">
          <div className="overflow-x-auto border-y border-slate-200">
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
                    <td className="break-words align-top px-3 py-3 font-semibold">{visit.visitNumber}</td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">{clinicalItemText(visit.complaints, masterOptions.complaints)}</td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">{clinicalItemText(visit.diagnoses, masterOptions.diagnoses)}</td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">{clinicalItemText(visit.treatments, masterOptions.treatments)}</td>
                    <td className="break-words align-top px-3 py-3 leading-relaxed">{medicineText(visit)}</td>
                    <td className="align-top px-3 py-3">{visit.followUp?.followUpDate ? formatDate(visit.followUp.followUpDate) : '-'}</td>
                    <td className="align-top px-3 py-3"><button className="inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={() => navigate(`/app/visits/${visit.id}`)} type="button"><ViewIcon /> Open</button></td>
                  </tr>
                ))}
                {!completedVisits.length ? (
                  <tr><td className="p-5 text-center text-sm text-slate-500" colSpan={8}>No completed clinical visits yet.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeTab === 'DEMOGRAPHICS' ? (
        <section className="mt-3 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-2">
            <h2 className="text-base font-semibold">Demographics</h2>
            <button className="inline-flex h-8 items-center gap-2 rounded-md px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={openEditPatient} type="button"><EditIcon /> Edit</button>
          </div>
          <div className="grid gap-x-8 gap-y-3 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <DetailItem label="Patient Number" value={patient.patientNumber} />
            <DetailItem label="Name" value={patientName(patient)} />
            <DetailItem label="Date of Birth" value={formatDate(patient.dateOfBirth)} />
            <DetailItem label="Age / Gender" value={`${patient.age ?? '-'} Years / ${patient.gender}`} />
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
        <section className="mt-3 bg-white p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Patient-Level Allergies</h2>
            <button className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800" onClick={openAddAllergy} type="button"><AddIcon /> Add Allergy</button>
          </div>
          <div className="mt-3 overflow-x-auto border-y border-slate-200">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr><th className="px-3 py-2.5">Allergy</th><th className="px-3 py-2.5">Type</th><th className="px-3 py-2.5">Reaction / Notes</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Date Added</th><th className="px-3 py-2.5">Actions</th></tr>
              </thead>
              <tbody>
                {allergies.map((allergy) => (
                  <tr className="border-t border-slate-100" key={allergy.id}>
                    <td className="px-3 py-2.5 font-semibold">{allergy.customName ?? allergy.allergyMasterId}</td>
                    <td className="px-3 py-2.5">{allergy.type}</td>
                    <td className="px-3 py-2.5">{allergy.notes ?? '-'}</td>
                    <td className="px-3 py-2.5">{allergy.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-2.5">{formatDate(allergy.createdAt)}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex gap-1.5">
                        <button className="grid h-8 w-8 place-items-center rounded-md text-teal-700 hover:bg-teal-50" onClick={() => openEditAllergy(allergy)} type="button"><EditIcon /></button>
                        {allergy.isActive ? <button className="grid h-8 w-8 place-items-center rounded-md text-rose-700 hover:bg-rose-50" onClick={() => void deactivateAllergy(allergy)} type="button"><DeleteIcon /></button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
                {!allergies.length ? <tr><td className="p-5 text-center text-sm text-slate-500" colSpan={6}>No allergies recorded.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {activeTab === 'NOTES' ? (
        <section className="mt-3 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Patient Notes</h2>
            <button className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800" onClick={openAddNote} type="button"><AddIcon /> Add Note</button>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {notes.map((note) => (
              <article className="py-3" key={note.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{formatDate(note.createdAt)}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{note.note}</p>
                    <p className="mt-1 text-xs text-slate-500">Author: {note.authorName ?? note.createdBy}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <button className="grid h-8 w-8 place-items-center rounded-md text-teal-700 hover:bg-teal-50" onClick={() => openEditNote(note)} type="button"><EditIcon /></button>
                    <button className="grid h-8 w-8 place-items-center rounded-md text-rose-700 hover:bg-rose-50" onClick={() => void deactivateNote(note)} type="button"><DeleteIcon /></button>
                  </div>
                </div>
              </article>
            ))}
            {!notes.length ? <p className="py-5 text-center text-sm text-slate-500">No patient-level notes yet.</p> : null}
          </div>
        </section>
      ) : null}

      {modal === 'EDIT_PATIENT' ? (
        <Modal title="Edit Patient Details" onClose={closeModal}>
          <form noValidate onSubmit={savePatient}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <PatientPhotoField
                  initials={patientFormInitials(patientForm)}
                  name={`${patientForm.firstName} ${patientForm.lastName}`.trim() || 'Patient'}
                  onChange={(value) => updatePatientField('profilePhoto', value)}
                  onError={(message) => setFieldErrors((current) => ({ ...current, profilePhoto: message }))}
                  value={patientForm.profilePhoto}
                />
                <FieldError message={fieldErrors.profilePhoto} />
              </div>
              <label className="text-sm font-medium text-slate-700">First Name <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.firstName} onChange={(event) => updatePatientField('firstName', event.target.value)} /><FieldError message={fieldErrors.firstName} /></label>
              <label className="text-sm font-medium text-slate-700">Last Name<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.lastName} onChange={(event) => updatePatientField('lastName', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Mobile <RequiredMark /><div className="mt-1"><PhoneInput value={patientForm.mobile} onChange={(value) => updatePatientField('mobile', value)} /></div><FieldError message={fieldErrors.mobile} /></label>
              <label className="text-sm font-medium text-slate-700">Alternate Mobile<div className="mt-1"><PhoneInput value={patientForm.alternateMobile} onChange={(value) => updatePatientField('alternateMobile', value)} /></div></label>
              <label className="text-sm font-medium text-slate-700">Email<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.email} onChange={(event) => updatePatientField('email', event.target.value)} /><FieldError message={fieldErrors.email} /></label>
              <label className="text-sm font-medium text-slate-700">Gender <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.gender} onChange={(event) => updatePatientField('gender', event.target.value)}><option>MALE</option><option>FEMALE</option><option>OTHER</option></select></label>
              <label className="text-sm font-medium text-slate-700">Age<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" max="130" min="0" type="number" value={patientForm.age ?? ''} onChange={(event) => updatePatientField('age', event.target.value ? Number(event.target.value) : undefined)} /><FieldError message={fieldErrors.age} /></label>
              <label className="text-sm font-medium text-slate-700">Date of Birth<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="date" value={patientForm.dateOfBirth} onChange={(event) => updatePatientField('dateOfBirth', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Blood Group<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.bloodGroup} onChange={(event) => updatePatientField('bloodGroup', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Occupation<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.occupation} onChange={(event) => updatePatientField('occupation', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Locality<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.locality} onChange={(event) => updatePatientField('locality', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">City<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.city} onChange={(event) => updatePatientField('city', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">State<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.state} onChange={(event) => updatePatientField('state', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Pincode<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.pincode} onChange={(event) => updatePatientField('pincode', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Referred By<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.referredBy} onChange={(event) => updatePatientField('referredBy', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Emergency Contact Name<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.emergencyContactName} onChange={(event) => updatePatientField('emergencyContactName', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Emergency Contact Phone<div className="mt-1"><PhoneInput value={patientForm.emergencyContactPhone} onChange={(value) => updatePatientField('emergencyContactPhone', value)} /></div></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Address<textarea className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2" value={patientForm.address} onChange={(event) => updatePatientField('address', event.target.value)} /></label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button>
              <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save Changes</button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'APPOINTMENT' ? (
        <Modal title="Book Appointment" onClose={closeModal}>
          <form noValidate onSubmit={bookAppointment}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Branch <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={appointmentForm.branchId} onChange={(event) => setAppointmentForm((current) => ({ ...current, branchId: event.target.value }))}><option value="">Select Branch</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><FieldError message={fieldErrors.branchId} /></label>
              <label className="text-sm font-medium text-slate-700">Doctor <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={appointmentForm.doctorId} onChange={(event) => setAppointmentForm((current) => ({ ...current, doctorId: event.target.value }))}><option value="">Select Doctor</option>{options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select><FieldError message={fieldErrors.doctorId} /></label>
              <label className="text-sm font-medium text-slate-700">Date <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="date" value={appointmentForm.appointmentDate} onChange={(event) => setAppointmentForm((current) => ({ ...current, appointmentDate: event.target.value }))} /><FieldError message={fieldErrors.appointmentDate} /></label>
              <label className="text-sm font-medium text-slate-700">Time <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="time" value={appointmentForm.appointmentTime} onChange={(event) => setAppointmentForm((current) => ({ ...current, appointmentTime: event.target.value }))} /><FieldError message={fieldErrors.appointmentTime} /></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Reason<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={appointmentForm.reason} onChange={(event) => setAppointmentForm((current) => ({ ...current, reason: event.target.value }))} /></label>
            </div>
            <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button><button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Book</button></div>
          </form>
        </Modal>
      ) : null}

      {modal === 'VISIT' ? (
        <Modal title="Start Visit" onClose={closeModal}>
          <form noValidate onSubmit={startVisit}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Branch <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={visitForm.branchId} onChange={(event) => setVisitForm((current) => ({ ...current, branchId: event.target.value }))}><option value="">Select Branch</option>{options.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><FieldError message={fieldErrors.branchId} /></label>
              <label className="text-sm font-medium text-slate-700">Doctor<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={visitForm.doctorId} onChange={(event) => setVisitForm((current) => ({ ...current, doctorId: event.target.value }))}><option value="">Use current doctor / select if admin</option>{options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Visit Type<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={visitForm.visitType} onChange={(event) => setVisitForm((current) => ({ ...current, visitType: event.target.value as Visit['visitType'] }))}><option>NEW_CONSULTATION</option><option>FOLLOW_UP</option></select></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Reason<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={visitForm.reasonForVisit} onChange={(event) => setVisitForm((current) => ({ ...current, reasonForVisit: event.target.value }))} /></label>
            </div>
            <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button><button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Start Visit</button></div>
          </form>
        </Modal>
      ) : null}

      {modal === 'ALLERGY' ? (
        <Modal title={selectedAllergy ? 'Edit Allergy' : 'Add Allergy'} onClose={closeModal}>
          <form noValidate onSubmit={addAllergy}>
            <label className="block text-sm font-medium text-slate-700">Allergy <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={allergyForm.customName} onChange={(event) => setAllergyForm((current) => ({ ...current, customName: event.target.value }))} /><FieldError message={fieldErrors.customName} /></label>
            <label className="mt-4 block text-sm font-medium text-slate-700">Type<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={allergyForm.type} onChange={(event) => setAllergyForm((current) => ({ ...current, type: event.target.value as PatientAllergy['type'] }))}><option>DRUG</option><option>FOOD</option><option>OTHER</option></select></label>
            <label className="mt-4 block text-sm font-medium text-slate-700">Notes<textarea className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2" value={allergyForm.notes} onChange={(event) => setAllergyForm((current) => ({ ...current, notes: event.target.value }))} /></label>
            <div className="mt-6 flex justify-end gap-2"><button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button><button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save</button></div>
          </form>
        </Modal>
      ) : null}

      {modal === 'NOTE' ? (
        <Modal title={selectedNote ? 'Edit Patient Note' : 'Add Patient Note'} onClose={closeModal}>
          <form noValidate onSubmit={saveNote}>
            <label className="block text-sm font-medium text-slate-700">
              Note <RequiredMark />
              <textarea className="mt-1 min-h-32 w-full rounded-md border border-slate-300 px-3 py-2" value={noteForm.note} onChange={(event) => setNoteForm({ note: event.target.value })} />
              <FieldError message={fieldErrors.note} />
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button>
              <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save</button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'PREVIOUS_VISIT' && selectedVisit ? (
        <Modal title={`Visit ${selectedVisit.visitNumber}`} onClose={closeModal}>
          <div className="space-y-4 text-sm">
            <p><span className="font-semibold">Status:</span> {selectedVisit.status}</p>
            <p><span className="font-semibold">History:</span> {selectedVisit.historyNotes ?? '-'}</p>
            <p><span className="font-semibold">Prescription:</span> {selectedVisit.medicines?.map((item) => `${item.medicineName} ${item.frequencyText}`).join(', ') || '-'}</p>
            <button className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={() => navigate(`/app/visits/${selectedVisit.id}`)} type="button"><ViewIcon /> Open Visit</button>
          </div>
        </Modal>
      ) : null}
    </section>
  );
};

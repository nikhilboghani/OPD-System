import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';

import { AddIcon, EditIcon, IconButton, ViewIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import { patientsApi, type CreatePatientInput, type Patient } from '../infrastructure/clinical.api';
import { PatientPhotoField } from './PatientPhotoField';

const pageSize = 8;
const initialForm: CreatePatientInput = {
  firstName: '',
  lastName: '',
  mobile: '',
  alternateMobile: '',
  email: '',
  gender: 'MALE',
  age: undefined,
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
  profilePhoto: undefined,
};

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

const cleanPatientPayload = (form: CreatePatientInput, allowDuplicate = false): CreatePatientInput => ({
  firstName: form.firstName.trim(),
  lastName: form.lastName?.trim() || undefined,
  mobile: form.mobile.trim(),
  alternateMobile: form.alternateMobile?.trim() || undefined,
  email: form.email?.trim() || undefined,
  gender: form.gender,
  age: form.age,
  dateOfBirth: form.dateOfBirth || undefined,
  bloodGroup: form.bloodGroup?.trim() || undefined,
  occupation: form.occupation?.trim() || undefined,
  locality: form.locality?.trim() || undefined,
  city: form.city?.trim() || undefined,
  state: form.state?.trim() || undefined,
  pincode: form.pincode?.trim() || undefined,
  address: form.address?.trim() || undefined,
  referredBy: form.referredBy?.trim() || undefined,
  emergencyContactName: form.emergencyContactName?.trim() || undefined,
  emergencyContactPhone: form.emergencyContactPhone?.trim() || undefined,
  profilePhoto: form.profilePhoto === '' ? '' : form.profilePhoto?.trim() || undefined,
  allowDuplicate,
});

const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();
const formInitials = (form: CreatePatientInput) =>
  `${form.firstName?.trim().charAt(0) ?? ''}${form.lastName?.trim().charAt(0) ?? ''}`.toUpperCase() || 'PT';

export const PatientsPage = () => {
  const navigate = useNavigate();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'ADD' | 'EDIT' | 'DUPLICATE'>();
  const [selectedPatient, setSelectedPatient] = useState<Patient>();
  const [duplicatePatient, setDuplicatePatient] = useState<Patient>();
  const [form, setForm] = useState<CreatePatientInput>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [currentPage, setCurrentPage] = useState(1);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    try {
      const response = await patientsApi.list(search);
      setPatients(response.data.patients);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load patients.'));
    }
  }, [search, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const paginatedPatients = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return patients.slice(start, start + pageSize);
  }, [patients, currentPage]);

  const closeModal = () => {
    setModal(undefined);
    setSelectedPatient(undefined);
    setDuplicatePatient(undefined);
    setForm(initialForm);
    setFieldErrors({});
  };

  const updateField = (field: keyof CreatePatientInput, value: string | number | undefined) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openAdd = () => {
    setForm(initialForm);
    setFieldErrors({});
    setModal('ADD');
  };

  const openEdit = (patient: Patient) => {
    setSelectedPatient(patient);
    setForm({
      firstName: patient.firstName,
      lastName: patient.lastName ?? '',
      mobile: patient.mobile,
      alternateMobile: patient.alternateMobile ?? '',
      email: patient.email ?? '',
      gender: patient.gender,
      age: patient.age,
      dateOfBirth: patient.dateOfBirth?.slice(0, 10) ?? '',
      bloodGroup: patient.bloodGroup ?? '',
      occupation: patient.occupation ?? '',
      locality: patient.locality ?? '',
      city: patient.city ?? '',
      state: patient.state ?? '',
      pincode: patient.pincode ?? '',
      address: patient.address ?? '',
      referredBy: patient.referredBy ?? '',
      emergencyContactName: patient.emergencyContactName ?? '',
      emergencyContactPhone: patient.emergencyContactPhone ?? '',
      profilePhoto: patient.profilePhoto,
    });
    setFieldErrors({});
    setModal('EDIT');
  };

  const submitPatient = async (allowDuplicate = false) => {
    const parsed = patientSchema.safeParse(form);

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      const payload = cleanPatientPayload(form, allowDuplicate);
      const response =
        modal === 'EDIT' && selectedPatient
          ? await patientsApi.update(selectedPatient.id, payload)
          : await patientsApi.create(payload);

      if ('requiresConfirmation' in response.data && response.data.requiresConfirmation && response.data.duplicate) {
        setDuplicatePatient(response.data.duplicate);
        setModal('DUPLICATE');
        return;
      }

      const patient = response.data.patient;

      if (patient) {
        showSuccess(modal === 'EDIT' ? 'Patient updated successfully' : 'Patient created successfully');
        closeModal();
        navigate(`/app/patients/${patient.id}`);
      }
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save patient.'));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitPatient(false);
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    void load();
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Search, register and open patient clinical profiles.</p>
        </div>
        <button className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white" onClick={openAdd} type="button">
          <AddIcon /> Add Patient
        </button>
      </div>

      <div className="mt-4 bg-white p-3 sm:p-4">
        <form className="grid gap-3 md:grid-cols-[1fr_auto]" onSubmit={handleSearch}>
          <input className="rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Search by name, mobile or patient number..." value={search} onChange={(event) => setSearch(event.target.value)} />
          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold" type="submit">Search</button>
        </form>

        <div className="mt-4 grid gap-3 md:hidden">
          {paginatedPatients.map((patient, index) => (
            <article className="bg-slate-50 p-4" key={patient.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-teal-700">{patient.patientNumber}</p>
                  <h2 className="mt-1 text-base font-semibold text-slate-950">{patientName(patient)}</h2>
                  <p className="mt-1 text-sm text-slate-500">{patient.age ?? '-'} years / {patient.gender}</p>
                </div>
                <span className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-500">
                  #{(currentPage - 1) * pageSize + index + 1}
                </span>
              </div>
              <p className="mt-3 text-sm font-medium text-slate-700">{patient.mobile}</p>
              <div className="mt-4 flex gap-2">
                <button className="flex-1 rounded-md bg-teal-700 px-3 py-2 text-sm font-semibold text-white" onClick={() => navigate(`/app/patients/${patient.id}`)} type="button">
                  Open
                </button>
                <button className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700" onClick={() => openEdit(patient)} type="button">
                  Edit
                </button>
              </div>
            </article>
          ))}
          {!patients.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
              <p className="font-semibold text-slate-800">No patients found</p>
              <p className="mt-1 text-sm text-slate-500">Register a patient or try another search.</p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 hidden overflow-x-auto border-y border-slate-200 md:block">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-16 px-3 py-3">Sr No</th>
                <th className="px-3 py-2.5">Patient Number</th>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Age/Gender</th>
                <th className="px-3 py-2.5">Mobile</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedPatients.map((patient, index) => (
                <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={patient.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                  <td className="px-3 py-2.5 font-semibold">{patient.patientNumber}</td>
                  <td className="px-3 py-2.5">{patientName(patient)}</td>
                  <td className="px-3 py-2.5">{patient.age ?? '-'} / {patient.gender}</td>
                  <td className="px-3 py-2.5">{patient.mobile}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <IconButton label="Open patient" onClick={() => navigate(`/app/patients/${patient.id}`)}><ViewIcon /></IconButton>
                      <IconButton label="Edit patient" onClick={() => openEdit(patient)} tone="primary"><EditIcon /></IconButton>
                    </div>
                  </td>
                </tr>
              ))}
              {!patients.length ? (
                <tr>
                  <td className="border-t border-slate-200 p-6 text-center text-sm text-slate-500" colSpan={6}>
                    No patients found. Register a patient or try another search.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} pageSize={pageSize} totalItems={patients.length} onPageChange={setCurrentPage} />
      </div>

      {(modal === 'ADD' || modal === 'EDIT') ? (
        <Modal title={modal === 'ADD' ? 'Add Patient' : 'Edit Patient'} onClose={closeModal}>
          <form noValidate onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <PatientPhotoField
                  initials={formInitials(form)}
                  name={`${form.firstName} ${form.lastName ?? ''}`.trim() || 'Patient'}
                  onChange={(value) => updateField('profilePhoto', value)}
                  onError={(message) => setFieldErrors((current) => ({ ...current, profilePhoto: message }))}
                  value={form.profilePhoto}
                />
                <FieldError message={fieldErrors.profilePhoto} />
              </div>
              <label className="text-sm font-medium text-slate-700">First Name <RequiredMark /><input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.firstName} onChange={(event) => updateField('firstName', event.target.value)} /><FieldError message={fieldErrors.firstName} /></label>
              <label className="text-sm font-medium text-slate-700">Last Name<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.lastName ?? ''} onChange={(event) => updateField('lastName', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Mobile <RequiredMark /><div className="mt-1"><PhoneInput value={form.mobile} onChange={(value) => updateField('mobile', value)} /></div><FieldError message={fieldErrors.mobile} /></label>
              <label className="text-sm font-medium text-slate-700">Alternate Mobile<div className="mt-1"><PhoneInput value={form.alternateMobile ?? ''} onChange={(value) => updateField('alternateMobile', value)} /></div></label>
              <label className="text-sm font-medium text-slate-700">Email<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.email ?? ''} onChange={(event) => updateField('email', event.target.value)} /><FieldError message={fieldErrors.email} /></label>
              <label className="text-sm font-medium text-slate-700">Gender <RequiredMark /><select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.gender} onChange={(event) => updateField('gender', event.target.value)}><option>MALE</option><option>FEMALE</option><option>OTHER</option></select></label>
              <label className="text-sm font-medium text-slate-700">Age<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" max="130" min="0" type="number" value={form.age ?? ''} onChange={(event) => updateField('age', event.target.value ? Number(event.target.value) : undefined)} /><FieldError message={fieldErrors.age} /></label>
              <label className="text-sm font-medium text-slate-700">Date of Birth<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" type="date" value={form.dateOfBirth ?? ''} onChange={(event) => updateField('dateOfBirth', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Blood Group<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.bloodGroup ?? ''} onChange={(event) => updateField('bloodGroup', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Occupation<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.occupation ?? ''} onChange={(event) => updateField('occupation', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Locality<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.locality ?? ''} onChange={(event) => updateField('locality', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">City<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.city ?? ''} onChange={(event) => updateField('city', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">State<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.state ?? ''} onChange={(event) => updateField('state', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Pincode<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.pincode ?? ''} onChange={(event) => updateField('pincode', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Referred By<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.referredBy ?? ''} onChange={(event) => updateField('referredBy', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Emergency Contact Name<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.emergencyContactName ?? ''} onChange={(event) => updateField('emergencyContactName', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Emergency Contact Phone<div className="mt-1"><PhoneInput value={form.emergencyContactPhone ?? ''} onChange={(value) => updateField('emergencyContactPhone', value)} /></div></label>
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Address<textarea className="mt-1 min-h-24 w-full rounded-md border border-slate-300 px-3 py-2" value={form.address ?? ''} onChange={(event) => updateField('address', event.target.value)} /></label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button>
              <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save Patient</button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'DUPLICATE' && duplicatePatient ? (
        <Modal title="Possible Existing Patient" onClose={closeModal}>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">{patientName(duplicatePatient)}</p>
            <p className="mt-1">{duplicatePatient.patientNumber} - {duplicatePatient.mobile}</p>
            <p className="mt-1">{duplicatePatient.gender}, {duplicatePatient.age ?? '-'} years</p>
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={() => navigate(`/app/patients/${duplicatePatient.id}`)} type="button">Open Existing Patient</button>
            <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => void submitPatient(true)} type="button">Continue Creating Anyway</button>
          </div>
        </Modal>
      ) : null}
    </section>
  );
};

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';

import {
  AddIcon,
  EditIcon,
  IconButton,
  SearchIcon,
  ViewAction,
} from '@/shared/components/IconButton';
import { Modal } from '@/shared/components/Modal';
import { Loader, PageLoader } from '@/shared/components/Loader';
import { Pagination } from '@/shared/components/Pagination';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import { patientsApi, type CreatePatientInput, type Patient } from '../infrastructure/clinical.api';
import { PatientFields } from './PatientFields';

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

const patientSchema = z.object({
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
});

const cleanPatientPayload = (
  form: CreatePatientInput,
  allowDuplicate = false,
): CreatePatientInput => ({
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
  const [isLoading, setIsLoading] = useState(true);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await patientsApi.list(search);
      setPatients(response.data.patients);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load patients.'));
    } finally {
      setIsLoading(false);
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

  if (isLoading && patients.length === 0) {
    return <PageLoader label="Loading patients" />;
  }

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

      if (
        'requiresConfirmation' in response.data &&
        response.data.requiresConfirmation &&
        response.data.duplicate
      ) {
        setDuplicatePatient(response.data.duplicate);
        setModal('DUPLICATE');
        return;
      }

      const patient = response.data.patient;

      if (patient) {
        showSuccess(
          modal === 'EDIT' ? 'Patient updated successfully' : 'Patient created successfully',
        );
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
    <PullToRefresh onRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-slate-950 sm:text-2xl">
            Patient directory
          </h2>
        </div>
        <button
          aria-label="Add patient"
          className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-800"
          onClick={openAdd}
          title="Add patient"
          type="button"
        >
          <AddIcon /> <span>Add Patient</span>
        </button>
      </div>
      {isLoading ? (
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
          <Loader className="size-4" label="Refreshing patients" />
          Refreshing patients
        </div>
      ) : null}

      <div className="mt-4 min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <form className="relative flex items-center" onSubmit={handleSearch}>
          <input
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-11 text-sm focus:bg-white"
            aria-label="Search by name, mobile or patient number"
            placeholder="Name, mobile or patient number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button
            aria-label="Search patients"
            className="absolute left-0 grid size-11 place-items-center rounded-xl text-slate-500 hover:text-brand-700"
            title="Search"
            type="submit"
          >
            <SearchIcon />
          </button>
        </form>

        <div className="mt-2 divide-y divide-slate-200 md:hidden">
          {paginatedPatients.map((patient, index) => (
            <article className="flex min-w-0 items-center gap-1" key={patient.id}>
              <Link
                to={'/app/patients/' + patient.id}
                className="flex min-w-0 flex-1 items-center gap-3 py-3 active:bg-brand-50"
              >
                <div className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-50 text-sm font-bold text-brand-900 ring-1 ring-brand-100">
                  {patient.profilePhoto ? (
                    <img
                      alt={patientName(patient)}
                      className="h-full w-full object-cover"
                      src={patient.profilePhoto}
                    />
                  ) : (
                    <>
                      {patient.firstName.charAt(0)}
                      {patient.lastName?.charAt(0) ?? ''}
                    </>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="min-w-0 wrap-anywhere text-base font-semibold leading-5 text-slate-950">
                    {patientName(patient)}
                  </h2>
                  <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="text-xs font-medium text-brand-800 wrap-anywhere">
                      {patient.patientNumber || `#${(currentPage - 1) * pageSize + index + 1}`}
                    </span>
                    <span className="min-w-0 truncate text-xs font-medium text-slate-600">
                      {patient.age != null && patient.age + ' yr '}
                      {patient.gender?.toLowerCase()}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-medium text-slate-600">
                    {patient.mobile}
                  </p>
                  {(patient.locality || patient.city || patient.address) && (
                    <p className="truncate text-xs text-slate-500">
                      {patient.locality || patient.city || patient.address}
                    </p>
                  )}
                </div>
              </Link>
              <div className="flex shrink-0 items-center gap-1">
                <ViewAction label="View patient" to={'/app/patients/' + patient.id} />
                <IconButton label="Edit patient" onClick={() => openEdit(patient)} tone="primary">
                  <EditIcon />
                </IconButton>
              </div>
            </article>
          ))}
          {!patients.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
              <p className="font-semibold text-slate-800">No patients found</p>
              <p className="mt-1 text-sm text-slate-500">
                Register a patient or try another search.
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 hidden overflow-x-auto border-y border-slate-200 md:block">
          <table className="w-full min-w-[640px] text-left text-sm [&_td]:align-middle [&_td]:border-b [&_td]:border-slate-100">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-12 px-3 py-3">#</th>
                <th className="px-3 py-2.5">Patient ID</th>
                <th className="px-3 py-2.5">Name</th>
                <th className="px-3 py-2.5">Age / Gender</th>
                <th className="px-3 py-2.5">Mobile</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedPatients.map((patient, index) => (
                <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={patient.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-500">
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className="px-3 py-3 font-medium text-brand-700">{patient.patientNumber}</td>
                  <td className="px-3 py-3">
                    <Link
                      to={'/app/patients/' + patient.id}
                      className="flex items-center gap-3 font-semibold hover:text-brand-700"
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs text-brand-800"
                      >
                        {patient.profilePhoto ? (
                          <img
                            alt=""
                            className="size-9 rounded-full object-cover"
                            src={patient.profilePhoto}
                          />
                        ) : (
                          <>
                            {patient.firstName.charAt(0)}
                            {patient.lastName?.charAt(0)}
                          </>
                        )}
                      </span>
                      {patientName(patient)}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">
                    {patient.age ?? '-'} / {patient.gender}
                  </td>
                  <td className="px-3 py-2.5">{patient.mobile}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <ViewAction label="View patient" to={'/app/patients/' + patient.id} />
                      <IconButton
                        label="Edit patient"
                        onClick={() => openEdit(patient)}
                        tone="primary"
                      >
                        <EditIcon />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
              {!patients.length ? (
                <tr>
                  <td
                    className="border-t border-slate-200 p-6 text-center text-sm text-slate-500"
                    colSpan={6}
                  >
                    No patients found. Register a patient or try another search.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={patients.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {modal === 'ADD' || modal === 'EDIT' ? (
        <Modal title={modal === 'ADD' ? 'Add Patient' : 'Edit Patient'} onClose={closeModal}>
          <form noValidate onSubmit={handleSubmit}>
            <PatientFields
              form={form}
              errors={fieldErrors}
              update={updateField}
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
                Save Patient
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {modal === 'DUPLICATE' && duplicatePatient ? (
        <Modal title="Possible Existing Patient" onClose={closeModal}>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">{patientName(duplicatePatient)}</p>
            <p className="mt-1">
              {duplicatePatient.patientNumber} - {duplicatePatient.mobile}
            </p>
            <p className="mt-1">
              {duplicatePatient.gender}, {duplicatePatient.age ?? '-'} years
            </p>
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              onClick={() => navigate(`/app/patients/${duplicatePatient.id}`)}
              type="button"
            >
              Open Existing Patient
            </button>
            <button
              className="rounded-md bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
              onClick={() => void submitPatient(true)}
              type="button"
            >
              Continue Creating Anyway
            </button>
          </div>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

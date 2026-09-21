import type { ApiSuccessResponse } from '@proctology-opd/shared';
import axios from 'axios';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { httpClient } from '@/infrastructure/http/http-client';
import type { OfflineEntityType } from '@/shared/offline/offline-db';
import {
  getOfflineCache,
  getOfflineCacheAsync,
  getOfflineCacheKeys,
  setOfflineCache,
  setOfflineCacheAsync,
} from '@/shared/offline/offline-cache';
import { useOfflineQueueStore } from '@/shared/offline/offline-queue.store';

const authHeaders = (): Record<string, string> => {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const cacheKeys = {
  clinicalSettings: (type: SettingType, search: string, activeOnly: boolean) =>
    `clinical-settings.${type}.${search.trim().toLowerCase()}.${activeOnly}`,
  patients: (search: string) => `patients.${search.trim().toLowerCase()}`,
  patientDetail: (patientId: string) => `patients.detail.${patientId}`,
  appointmentOptions: 'appointments.options',
  appointments: (filters: AppointmentFilters) =>
    `appointments.${filters.date ?? ''}.${filters.branchId ?? ''}.${filters.doctorId ?? ''}.${filters.status ?? ''}`,
  patientVisits: (patientId: string) => `visits.patient.${patientId}`,
  visitDetail: (visitId: string) => `visits.detail.${visitId}`,
  patientBilling: (patientId: string) => `billing.patient.${patientId}`,
};

const isOfflineMode = () => typeof navigator !== 'undefined' && !navigator.onLine;

const shouldUseOfflineFallback = (error: unknown) =>
  isOfflineMode() || (axios.isAxiosError(error) && !error.response);

const successResponse = <TData>(message: string, data: TData): ApiSuccessResponse<TData> => ({
  success: true,
  message,
  data,
});

const temporaryId = (prefix: string) => `${prefix}-offline-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const queueRequest = (
  method: 'POST' | 'PUT' | 'DELETE',
  url: string,
  body: unknown,
  label: string,
  metadata?: { entityType?: OfflineEntityType; clientEntityId?: string },
) => useOfflineQueueStore.getState().enqueue({ method, url, body, label, ...metadata });

const listWithCache = async <TData>(
  url: string,
  cacheKey: string,
  fallbackData?: TData,
): Promise<ApiSuccessResponse<TData>> => {
  try {
    const response = await httpClient.get<ApiSuccessResponse<TData>>(url, { headers: authHeaders() });
    await setOfflineCacheAsync(cacheKey, response);
    return response;
  } catch (error) {
    const cached = await getOfflineCacheAsync<ApiSuccessResponse<TData>>(cacheKey);

    if (cached && shouldUseOfflineFallback(error)) {
      return cached;
    }

    if (fallbackData !== undefined && shouldUseOfflineFallback(error)) {
      return successResponse('Offline data not loaded yet', fallbackData);
    }

    throw error;
  }
};

const patchPatientsCache = (patcher: (patients: Patient[]) => Patient[]) => {
  const keys = new Set([cacheKeys.patients(''), ...getOfflineCacheKeys('patients.')]);

  keys.forEach((key) => {
    const cachedPatients = getOfflineCache<ApiSuccessResponse<{ patients: Patient[] }>>(key);

    if (!cachedPatients) {
      return;
    }

    const patients = Array.isArray(cachedPatients.data.patients) ? cachedPatients.data.patients : [];

    setOfflineCache(key, {
      ...cachedPatients,
      data: { patients: patcher(patients) },
    });
  });
};

const patchAppointmentsCache = (filters: AppointmentFilters, patcher: (appointments: Appointment[]) => Appointment[]) => {
  const keys = new Set([cacheKeys.appointments(filters), ...getOfflineCacheKeys('appointments.')]);

  keys.forEach((key) => {
    const cachedAppointments = getOfflineCache<ApiSuccessResponse<{ appointments: Appointment[] }>>(key);

    if (!cachedAppointments) {
      return;
    }

    const appointments = Array.isArray(cachedAppointments.data.appointments)
      ? cachedAppointments.data.appointments
      : [];

    setOfflineCache(key, {
      ...cachedAppointments,
      data: { appointments: patcher(appointments) },
    });
  });
};

const patchVisitsCache = (patientId: string, patcher: (visits: Visit[]) => Visit[]) => {
  const key = cacheKeys.patientVisits(patientId);
  const cachedVisits = getOfflineCache<ApiSuccessResponse<{ visits: Visit[] }>>(key);

  if (!cachedVisits) {
    return;
  }

  const visits = Array.isArray(cachedVisits.data.visits) ? cachedVisits.data.visits : [];

  setOfflineCache(key, {
    ...cachedVisits,
    data: { visits: patcher(visits) },
  });
};

export type SettingType =
  | 'COMPLAINT'
  | 'DIAGNOSIS'
  | 'ALLERGY'
  | 'MEDICINE'
  | 'ADVICE'
  | 'TREATMENT'
  | 'EXAMINATION_INSPECTION'
  | 'EXAMINATION_DRE'
  | 'EXAMINATION_PROCTOSCOPY'
  | 'EXAMINATION_LOCATION'
  | 'FREQUENCY'
  | 'PRESET';

export type ClinicalSetting = {
  id: string;
  type: SettingType;
  name?: string;
  description?: string;
  displayOrder?: number;
  allergyType?: 'DRUG' | 'FOOD' | 'OTHER';
  medicineName?: string;
  genericName?: string;
  strength?: string;
  form?: 'TABLET' | 'CAPSULE' | 'SYRUP' | 'CREAM' | 'OINTMENT' | 'POWDER' | 'INJECTION' | 'OTHER';
  defaultDosage?: string;
  defaultFrequencyId?: string;
  defaultDuration?: string;
  defaultInstruction?: string;
  advice?: string;
  category?: string;
  defaultCharge?: number;
  code?: string;
  complaintIds?: string[];
  diagnosisIds?: string[];
  medicines?: Array<{
    medicineId: string;
    dosage?: string;
    frequencyId?: string;
    duration?: string;
    instruction?: string;
  }>;
  adviceIds?: string[];
  treatmentIds?: string[];
  followUpDays?: number;
  isActive: boolean;
};

export type Patient = {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName?: string;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  dateOfBirth?: string;
  age?: number;
  bloodGroup?: string;
  occupation?: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  referredBy?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  profilePhoto?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  billingSummary?: BillingSummary;
};

export type PatientAllergy = {
  id: string;
  patientId: string;
  allergyMasterId?: string;
  customName?: string;
  type: 'DRUG' | 'FOOD' | 'OTHER';
  notes?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type PatientNote = {
  id: string;
  patientId: string;
  note: string;
  isActive: boolean;
  createdBy: string;
  authorName?: string;
  createdAt: string;
  updatedAt: string;
};

export type CreatePatientInput = {
  firstName: string;
  lastName?: string;
  mobile: string;
  alternateMobile?: string;
  email?: string;
  gender: Patient['gender'];
  dateOfBirth?: string;
  age?: number;
  bloodGroup?: string;
  occupation?: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  address?: string;
  referredBy?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  profilePhoto?: string;
  allowDuplicate?: boolean;
};

export type Appointment = {
  id: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  appointmentTime: string;
  reason?: string;
  notes?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
};

export type AppointmentOptions = {
  clinic?: {
    id: string;
    name: string;
    phone: string;
    email?: string;
    registrationNumber?: string;
    address?: string;
  } | null;
  branches: Array<{ id: string; name: string; phone?: string; address?: string }>;
  doctors: Array<{ id: string; name: string }>;
  patients: Array<{ id: string; patientNumber: string; name: string; mobile: string }>;
};

export type AppointmentFilters = {
  date?: string;
  branchId?: string;
  doctorId?: string;
  status?: Appointment['status'];
};

export type Visit = {
  id: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  appointmentId?: string;
  visitNumber: string;
  visitType: 'NEW_CONSULTATION' | 'FOLLOW_UP';
  reasonForVisit?: string;
  historyNotes?: string;
  examination?: Record<string, unknown>;
  complaints?: ClinicalItem[];
  diagnoses?: ClinicalItem[];
  medicines?: MedicineLine[];
  treatments?: ClinicalItem[];
  advice?: ClinicalItem[];
  allergyIds?: string[];
  documents?: VisitDocument[];
  followUp?: FollowUp;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startedAt: string;
  completedAt?: string;
  createdAt: string;
};

export type VisitDocument = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  note?: string;
  capturedAt: string;
};

export type Bill = {
  id: string;
  patientId: string;
  visitId: string;
  invoiceNumber: string;
  items: Array<{ label: string; amount: number }>;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  due: number;
  credit: number;
  payments: Array<{ amount: number; method: string; note?: string; receivedAt: string }>;
  notes?: string;
  createdAt: string;
};

export type BillingSummary = { total: number; paid: number; due: number; credit: number };

export type ClinicalItem = {
  masterId?: string;
  customText?: string;
  duration?: string;
  notes?: string;
  isPrimary?: boolean;
};

export type MedicineLine = {
  medicineId?: string;
  medicineName: string;
  strength?: string;
  dosage: string;
  frequencyId?: string;
  frequencyText: string;
  duration: string;
  instruction?: string;
};

export type FollowUp = {
  followUpRequired: boolean;
  followUpDate?: string;
  followUpAfterDays?: number;
  followUpNotes?: string;
};

export const clinicalSettingsApi = {
  seedDefaults: async () => {
    const url = '/clinical-settings/seed-defaults';
    const body = {};

    const createOfflineResponse = () => {
      queueRequest('POST', url, body, 'Seed default clinical settings');
      return successResponse('Default settings seed queued for sync', { created: 0, restored: 0, total: 0 });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ created: number; restored: number; total: number }>, Record<string, never>>(
        url,
        body,
        { headers: authHeaders() },
      );
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  list: (type: SettingType, search = '', activeOnly = true) =>
    listWithCache<{ settings: ClinicalSetting[] }>(
      `/clinical-settings/${type}?search=${encodeURIComponent(search)}&activeOnly=${activeOnly}`,
      cacheKeys.clinicalSettings(type, search, activeOnly),
      { settings: [] },
    ),
  create: async (type: SettingType, input: Partial<ClinicalSetting>) => {
    const url = `/clinical-settings/${type}`;

    const createOfflineResponse = () => {
      const setting: ClinicalSetting = {
        ...input,
        id: temporaryId('setting'),
        type,
        isActive: true,
      };
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);

      queueRequest('POST', url, input, `Create ${type.toLowerCase()} setting`, {
        entityType: 'clinical-setting',
        clientEntityId: setting.id,
      });
      setOfflineCache(key, successResponse('Offline clinical settings', { settings: [setting, ...(cached?.data.settings ?? [])] }));

      return successResponse('Clinical setting saved offline and queued for sync', { setting });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ setting: ClinicalSetting }>, Partial<ClinicalSetting>>(
        url,
        input,
        { headers: authHeaders() },
      );
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);
      setOfflineCache(key, successResponse(cached?.message ?? 'Clinical settings', { settings: [response.data.setting, ...(cached?.data.settings ?? [])] }));
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  update: async (type: SettingType, settingId: string, input: Partial<ClinicalSetting>) => {
    const url = `/clinical-settings/${type}/${settingId}`;

    const createOfflineResponse = () => {
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);
      const existing = cached?.data.settings.find((setting) => setting.id === settingId);
      const setting: ClinicalSetting = {
        id: settingId,
        type,
        isActive: input.isActive ?? existing?.isActive ?? true,
        ...existing,
        ...input,
      };

      queueRequest('PUT', url, input, `Update ${type.toLowerCase()} setting`);

      if (cached) {
        setOfflineCache(key, {
          ...cached,
          data: { settings: cached.data.settings.map((item) => (item.id === settingId ? setting : item)) },
        });
      }

      return successResponse('Clinical setting update saved offline and queued for sync', { setting });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.put<ApiSuccessResponse<{ setting: ClinicalSetting }>, Partial<ClinicalSetting>>(
        url,
        input,
        { headers: authHeaders() },
      );
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);

      if (cached) {
        setOfflineCache(key, {
          ...cached,
          data: { settings: cached.data.settings.map((item) => (item.id === settingId ? response.data.setting : item)) },
        });
      }

      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  delete: async (type: SettingType, settingId: string) => {
    const url = `/clinical-settings/${type}/${settingId}`;

    const createOfflineResponse = () => {
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);
      const setting = cached?.data.settings.find((item) => item.id === settingId) ?? {
        id: settingId,
        type,
        isActive: false,
      };

      queueRequest('DELETE', url, undefined, `Delete ${type.toLowerCase()} setting`);

      if (cached) {
        setOfflineCache(key, {
          ...cached,
          data: { settings: cached.data.settings.filter((item) => item.id !== settingId) },
        });
      }

      return successResponse('Clinical setting delete saved offline and queued for sync', { setting });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.delete<ApiSuccessResponse<{ setting: ClinicalSetting }>>(url, {
        headers: authHeaders(),
      });
      const key = cacheKeys.clinicalSettings(type, '', true);
      const cached = getOfflineCache<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(key);

      if (cached) {
        setOfflineCache(key, {
          ...cached,
          data: { settings: cached.data.settings.filter((item) => item.id !== settingId) },
        });
      }

      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

export const patientsApi = {
  list: (search = '') =>
    listWithCache<{ patients: Patient[] }>(
      `/patients?search=${encodeURIComponent(search)}`,
      cacheKeys.patients(search),
      { patients: [] },
    ),
  create: async (input: CreatePatientInput) => {
    const url = '/patients';

    const createOfflineResponse = () => {
      const patient: Patient = {
        ...input,
        id: temporaryId('patient'),
        patientNumber: 'Pending sync',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queueRequest('POST', url, input, `Create patient ${input.firstName} ${input.lastName ?? ''}`.trim(), {
        entityType: 'patient',
        clientEntityId: patient.id,
      });
      patchPatientsCache((patients) => [patient, ...patients]);
      setOfflineCache(cacheKeys.patientDetail(patient.id), successResponse('Offline patient profile', { patient, allergies: [], notes: [] }));

      return successResponse('Patient saved offline and queued for sync', { patient });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ patient?: Patient; duplicate?: Patient; requiresConfirmation?: boolean }>, CreatePatientInput>(
        url,
        input,
        { headers: authHeaders() },
      );

      if (response.data.patient) {
        patchPatientsCache((patients) => [response.data.patient as Patient, ...patients]);
        setOfflineCache(cacheKeys.patientDetail(response.data.patient.id), successResponse('Patient profile', { patient: response.data.patient, allergies: [], notes: [] }));
      }

      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  get: (patientId: string) =>
    listWithCache<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>(
      `/patients/${patientId}`,
      cacheKeys.patientDetail(patientId),
    ),
  update: async (patientId: string, input: Partial<CreatePatientInput>) => {
    const url = `/patients/${patientId}`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(cacheKeys.patientDetail(patientId));
      const patient: Patient = {
        id: patientId,
        patientNumber: cached?.data.patient.patientNumber ?? 'Pending sync',
        firstName: input.firstName ?? cached?.data.patient.firstName ?? '',
        lastName: input.lastName ?? cached?.data.patient.lastName,
        mobile: input.mobile ?? cached?.data.patient.mobile ?? '',
        alternateMobile: input.alternateMobile ?? cached?.data.patient.alternateMobile,
        email: input.email ?? cached?.data.patient.email,
        gender: input.gender ?? cached?.data.patient.gender ?? 'MALE',
        dateOfBirth: input.dateOfBirth ?? cached?.data.patient.dateOfBirth,
        age: input.age ?? cached?.data.patient.age,
        bloodGroup: input.bloodGroup ?? cached?.data.patient.bloodGroup,
        occupation: input.occupation ?? cached?.data.patient.occupation,
        locality: input.locality ?? cached?.data.patient.locality,
        city: input.city ?? cached?.data.patient.city,
        state: input.state ?? cached?.data.patient.state,
        pincode: input.pincode ?? cached?.data.patient.pincode,
        address: input.address ?? cached?.data.patient.address,
        referredBy: input.referredBy ?? cached?.data.patient.referredBy,
        emergencyContactName: input.emergencyContactName ?? cached?.data.patient.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone ?? cached?.data.patient.emergencyContactPhone,
        profilePhoto: input.profilePhoto ?? cached?.data.patient.profilePhoto,
        isActive: cached?.data.patient.isActive ?? true,
        createdAt: cached?.data.patient.createdAt,
        updatedAt: new Date().toISOString(),
        billingSummary: cached?.data.patient.billingSummary,
      };

      queueRequest('PUT', url, input, `Update patient ${patient.firstName} ${patient.lastName ?? ''}`.trim());
      patchPatientsCache((patients) => patients.map((item) => (item.id === patientId ? patient : item)));
      setOfflineCache(cacheKeys.patientDetail(patientId), successResponse('Offline patient profile', {
        patient,
        allergies: cached?.data.allergies ?? [],
        notes: cached?.data.notes ?? [],
        billingSummary: cached?.data.billingSummary,
      }));

      return successResponse('Patient update saved offline and queued for sync', { patient });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.put<ApiSuccessResponse<{ patient: Patient }>, Partial<CreatePatientInput>>(url, input, {
        headers: authHeaders(),
      });
      patchPatientsCache((patients) => patients.map((patient) => (patient.id === patientId ? response.data.patient : patient)));
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  addAllergy: async (patientId: string, input: { allergyMasterId?: string; customName?: string; type: PatientAllergy['type']; notes?: string }) => {
    const url = `/patients/${patientId}/allergies`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(cacheKeys.patientDetail(patientId));
      const allergy: PatientAllergy = {
        id: temporaryId('allergy'),
        patientId,
        allergyMasterId: input.allergyMasterId,
        customName: input.customName,
        type: input.type,
        notes: input.notes,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queueRequest('POST', url, input, 'Add patient allergy', {
        entityType: 'allergy',
        clientEntityId: allergy.id,
      });

      if (cached) {
        setOfflineCache(cacheKeys.patientDetail(patientId), {
          ...cached,
          data: { ...cached.data, allergies: [allergy, ...cached.data.allergies] },
        });
      }

      return successResponse('Allergy saved offline and queued for sync', { allergy });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ allergy: PatientAllergy }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  updateAllergy: async (patientId: string, allergyId: string, input: Partial<Pick<PatientAllergy, 'customName' | 'type' | 'notes' | 'isActive'>>) => {
    const url = `/patients/${patientId}/allergies/${allergyId}`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(cacheKeys.patientDetail(patientId));
      const existing = cached?.data.allergies.find((allergy) => allergy.id === allergyId);
      const allergy: PatientAllergy = {
        id: allergyId,
        patientId,
        type: input.type ?? existing?.type ?? 'OTHER',
        isActive: input.isActive ?? existing?.isActive ?? true,
        allergyMasterId: existing?.allergyMasterId,
        customName: input.customName ?? existing?.customName,
        notes: input.notes ?? existing?.notes,
        createdAt: existing?.createdAt,
        updatedAt: new Date().toISOString(),
      };

      queueRequest('PUT', url, input, 'Update patient allergy');

      if (cached) {
        setOfflineCache(cacheKeys.patientDetail(patientId), {
          ...cached,
          data: { ...cached.data, allergies: cached.data.allergies.map((item) => (item.id === allergyId ? allergy : item)) },
        });
      }

      return successResponse('Allergy update saved offline and queued for sync', { allergy });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.put<ApiSuccessResponse<{ allergy: PatientAllergy }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  addNote: async (patientId: string, input: { note: string }) => {
    const url = `/patients/${patientId}/notes`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(cacheKeys.patientDetail(patientId));
      const currentUser = useAuthStore.getState().currentUser;
      const note: PatientNote = {
        id: temporaryId('note'),
        patientId,
        note: input.note,
        isActive: true,
        createdBy: currentUser?.id ?? 'offline-user',
        authorName: currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : 'Offline user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queueRequest('POST', url, input, 'Add patient note', {
        entityType: 'note',
        clientEntityId: note.id,
      });

      if (cached) {
        setOfflineCache(cacheKeys.patientDetail(patientId), {
          ...cached,
          data: { ...cached.data, notes: [note, ...cached.data.notes] },
        });
      }

      return successResponse('Note saved offline and queued for sync', { note });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ note: PatientNote }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  updateNote: async (patientId: string, noteId: string, input: { note?: string; isActive?: boolean }) => {
    const url = `/patients/${patientId}/notes/${noteId}`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(cacheKeys.patientDetail(patientId));
      const existing = cached?.data.notes.find((note) => note.id === noteId);
      const note: PatientNote = {
        id: noteId,
        patientId,
        note: input.note ?? existing?.note ?? '',
        isActive: input.isActive ?? existing?.isActive ?? true,
        createdBy: existing?.createdBy ?? useAuthStore.getState().currentUser?.id ?? 'offline-user',
        authorName: existing?.authorName,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queueRequest('PUT', url, input, 'Update patient note');

      if (cached) {
        setOfflineCache(cacheKeys.patientDetail(patientId), {
          ...cached,
          data: { ...cached.data, notes: cached.data.notes.map((item) => (item.id === noteId ? note : item)) },
        });
      }

      return successResponse('Note update saved offline and queued for sync', { note });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.put<ApiSuccessResponse<{ note: PatientNote }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

export const appointmentsApi = {
  options: () =>
    listWithCache<AppointmentOptions>(
      '/appointments/options',
      cacheKeys.appointmentOptions,
      { branches: [], doctors: [], patients: [] },
    ),
  list: (filters: AppointmentFilters) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      }
    });
    return listWithCache<{ appointments: Appointment[] }>(
      `/appointments?${params.toString()}`,
      cacheKeys.appointments(filters),
      { appointments: [] },
    );
  },
  create: async (input: Omit<Appointment, 'id' | 'status'>) => {
    const url = '/appointments';

    const createOfflineResponse = () => {
      const appointment: Appointment = {
        ...input,
        id: temporaryId('appointment'),
        status: 'SCHEDULED',
      };
      const filters = { date: input.appointmentDate };

      queueRequest('POST', url, input, 'Create appointment', {
        entityType: 'appointment',
        clientEntityId: appointment.id,
      });
      patchAppointmentsCache(filters, (appointments) => [appointment, ...appointments]);

      return successResponse('Appointment saved offline and queued for sync', { appointment });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ appointment: Appointment }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
      patchAppointmentsCache({ date: input.appointmentDate }, (appointments) => [response.data.appointment, ...appointments]);
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  update: async (appointmentId: string, input: Partial<Omit<Appointment, 'id'>>) => {
    const url = `/appointments/${appointmentId}`;

    const createOfflineResponse = () => {
      const appointment: Appointment = {
        id: appointmentId,
        branchId: input.branchId ?? '',
        patientId: input.patientId ?? '',
        doctorId: input.doctorId ?? '',
        appointmentDate: input.appointmentDate ?? '',
        appointmentTime: input.appointmentTime ?? '',
        reason: input.reason,
        notes: input.notes,
        status: input.status ?? 'SCHEDULED',
      };

      queueRequest('PUT', url, input, 'Update appointment');

      if (appointment.appointmentDate) {
        patchAppointmentsCache({ date: appointment.appointmentDate }, (appointments) =>
          appointments.map((item) => (item.id === appointmentId ? { ...item, ...appointment } : item)),
        );
      }

      return successResponse('Appointment update saved offline and queued for sync', { appointment });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.put<ApiSuccessResponse<{ appointment: Appointment }>, typeof input>(url, input, {
        headers: authHeaders(),
      });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

export const visitsApi = {
  listByPatient: (patientId: string) =>
    listWithCache<{ visits: Visit[] }>(
      `/visits/patients/${patientId}`,
      cacheKeys.patientVisits(patientId),
      { visits: [] },
    ),
  create: async (input: {
    patientId: string;
    branchId: string;
    doctorId?: string;
    appointmentId?: string;
    visitType: Visit['visitType'];
    reasonForVisit?: string;
  }) => {
    const url = '/visits';

    const createOfflineResponse = () => {
      const visit: Visit = {
        ...input,
        id: temporaryId('visit'),
        doctorId: input.doctorId ?? useAuthStore.getState().currentUser?.id ?? '',
        visitNumber: 'Pending sync',
        status: 'IN_PROGRESS',
        startedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      queueRequest('POST', url, input, 'Create visit', {
        entityType: 'visit',
        clientEntityId: visit.id,
      });
      patchVisitsCache(input.patientId, (visits) => [visit, ...visits]);
      setOfflineCache(cacheKeys.visitDetail(visit.id), successResponse('Offline visit', { visit }));

      return successResponse('Visit saved offline and queued for sync', { visit });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ visit: Visit }>, typeof input>(url, input, { headers: authHeaders() });
      patchVisitsCache(input.patientId, (visits) => [response.data.visit, ...visits]);
      setOfflineCache(cacheKeys.visitDetail(response.data.visit.id), successResponse('Visit', { visit: response.data.visit }));
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  get: (visitId: string) =>
    listWithCache<{ visit: Visit }>(`/visits/${visitId}`, cacheKeys.visitDetail(visitId)),
  update: async (visitId: string, input: Partial<Visit>) => {
    const url = `/visits/${visitId}`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ visit: Visit }>>(cacheKeys.visitDetail(visitId));
      const visit: Visit = {
        ...cached?.data.visit,
        ...input,
        id: visitId,
        branchId: input.branchId ?? cached?.data.visit.branchId ?? '',
        patientId: input.patientId ?? cached?.data.visit.patientId ?? '',
        doctorId: input.doctorId ?? cached?.data.visit.doctorId ?? '',
        visitNumber: input.visitNumber ?? cached?.data.visit.visitNumber ?? 'Pending sync',
        visitType: input.visitType ?? cached?.data.visit.visitType ?? 'NEW_CONSULTATION',
        status: input.status ?? cached?.data.visit.status ?? 'IN_PROGRESS',
        startedAt: input.startedAt ?? cached?.data.visit.startedAt ?? new Date().toISOString(),
        createdAt: input.createdAt ?? cached?.data.visit.createdAt ?? new Date().toISOString(),
      };

      queueRequest('PUT', url, input, 'Update visit');
      setOfflineCache(cacheKeys.visitDetail(visitId), successResponse('Offline visit', { visit }));

      if (visit.patientId) {
        patchVisitsCache(visit.patientId, (visits) => visits.map((item) => (item.id === visitId ? visit : item)));
      }

      return successResponse('Visit update saved offline and queued for sync', { visit });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.put<ApiSuccessResponse<{ visit: Visit }>, Partial<Visit>>(url, input, {
        headers: authHeaders(),
      });
      setOfflineCache(cacheKeys.visitDetail(visitId), response);
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  complete: async (visitId: string, input: Partial<Visit>) => {
    const url = `/visits/${visitId}/complete`;

    const createOfflineResponse = () => {
      const cached = getOfflineCache<ApiSuccessResponse<{ visit: Visit }>>(cacheKeys.visitDetail(visitId));
      const visit: Visit = {
        ...cached?.data.visit,
        ...input,
        id: visitId,
        branchId: input.branchId ?? cached?.data.visit.branchId ?? '',
        patientId: input.patientId ?? cached?.data.visit.patientId ?? '',
        doctorId: input.doctorId ?? cached?.data.visit.doctorId ?? '',
        visitNumber: input.visitNumber ?? cached?.data.visit.visitNumber ?? 'Pending sync',
        visitType: input.visitType ?? cached?.data.visit.visitType ?? 'NEW_CONSULTATION',
        status: 'COMPLETED',
        startedAt: input.startedAt ?? cached?.data.visit.startedAt ?? new Date().toISOString(),
        completedAt: new Date().toISOString(),
        createdAt: input.createdAt ?? cached?.data.visit.createdAt ?? new Date().toISOString(),
      };

      queueRequest('POST', url, input, 'Complete visit');
      setOfflineCache(cacheKeys.visitDetail(visitId), successResponse('Offline visit', { visit }));

      if (visit.patientId) {
        patchVisitsCache(visit.patientId, (visits) => visits.map((item) => (item.id === visitId ? visit : item)));
      }

      return successResponse('Visit completion saved offline and queued for sync', { visit });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      const response = await httpClient.post<ApiSuccessResponse<{ visit: Visit }>, Partial<Visit>>(url, input, {
        headers: authHeaders(),
      });
      setOfflineCache(cacheKeys.visitDetail(visitId), response);
      return response;
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

export const billingApi = {
  listByPatient: (patientId: string) =>
    listWithCache<{ bills: Bill[]; summary: BillingSummary }>(
      `/billing/patients/${patientId}`,
      cacheKeys.patientBilling(patientId),
      { bills: [], summary: { total: 0, paid: 0, due: 0, credit: 0 } },
    ),
  create: async (input: { patientId: string; visitId: string; items: Array<{ label: string; amount: number }>; discount: number; payments: Array<{ amount: number; method: string; note?: string }>; notes?: string }) => {
    const url = '/billing';

    const createOfflineResponse = () => {
      const subtotal = input.items.reduce((total, item) => total + item.amount, 0);
      const paid = input.payments.reduce((total, payment) => total + payment.amount, 0);
      const total = Math.max(subtotal - input.discount, 0);
      const bill: Bill = {
        id: temporaryId('bill'),
        patientId: input.patientId,
        visitId: input.visitId,
        invoiceNumber: 'Pending sync',
        items: input.items,
        subtotal,
        discount: input.discount,
        total,
        paid,
        due: Math.max(total - paid, 0),
        credit: Math.max(paid - total, 0),
        payments: input.payments.map((payment) => ({ ...payment, receivedAt: new Date().toISOString() })),
        notes: input.notes,
        createdAt: new Date().toISOString(),
      };
      const key = cacheKeys.patientBilling(input.patientId);
      const cached = getOfflineCache<ApiSuccessResponse<{ bills: Bill[]; summary: BillingSummary }>>(key);
      const bills = [bill, ...(cached?.data.bills ?? [])];
      const summary = bills.reduce<BillingSummary>(
        (totals, item) => ({
          total: totals.total + item.total,
          paid: totals.paid + item.paid,
          due: totals.due + item.due,
          credit: totals.credit + item.credit,
        }),
        { total: 0, paid: 0, due: 0, credit: 0 },
      );

      queueRequest('POST', url, input, 'Create invoice', {
        entityType: 'bill',
        clientEntityId: bill.id,
      });
      setOfflineCache(key, successResponse('Offline billing', { bills, summary }));

      return successResponse('Invoice saved offline and queued for sync', { bill });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ bill: Bill }>, typeof input>(url, input, { headers: authHeaders() });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
  addPayment: async (billId: string, input: { amount: number; method: string; note?: string }) => {
    const url = `/billing/${billId}/payments`;

    const createOfflineResponse = () => {
      const cacheKey = getOfflineCacheKeys('billing.patient.').find((key) => {
        const cached = getOfflineCache<ApiSuccessResponse<{ bills: Bill[]; summary: BillingSummary }>>(key);
        return cached?.data.bills.some((bill) => bill.id === billId);
      });
      const cached = cacheKey
        ? getOfflineCache<ApiSuccessResponse<{ bills: Bill[]; summary: BillingSummary }>>(cacheKey)
        : undefined;
      const existingBill = cached?.data.bills.find((bill) => bill.id === billId);
      const paid = (existingBill?.paid ?? 0) + input.amount;
      const total = existingBill?.total ?? input.amount;
      const bill: Bill = {
        id: billId,
        patientId: existingBill?.patientId ?? '',
        visitId: existingBill?.visitId ?? '',
        invoiceNumber: existingBill?.invoiceNumber ?? 'Pending sync',
        items: existingBill?.items ?? [],
        subtotal: existingBill?.subtotal ?? total,
        discount: existingBill?.discount ?? 0,
        total,
        paid,
        due: Math.max(total - paid, 0),
        credit: Math.max(paid - total, 0),
        payments: [...(existingBill?.payments ?? []), { ...input, receivedAt: new Date().toISOString() }],
        notes: existingBill?.notes,
        createdAt: existingBill?.createdAt ?? new Date().toISOString(),
      };

      queueRequest('POST', url, input, 'Record payment');

      if (cached && cacheKey) {
        const bills = cached.data.bills.map((item) => (item.id === billId ? bill : item));
        const summary = bills.reduce<BillingSummary>(
          (totals, item) => ({
            total: totals.total + item.total,
            paid: totals.paid + item.paid,
            due: totals.due + item.due,
            credit: totals.credit + item.credit,
          }),
          { total: 0, paid: 0, due: 0, credit: 0 },
        );

        setOfflineCache(cacheKey, successResponse('Offline billing', { bills, summary }));
      }

      return successResponse('Payment saved offline and queued for sync', { bill });
    };

    if (isOfflineMode()) {
      return createOfflineResponse();
    }

    try {
      return await httpClient.post<ApiSuccessResponse<{ bill: Bill }>, typeof input>(url, input, { headers: authHeaders() });
    } catch (error) {
      if (shouldUseOfflineFallback(error)) {
        return createOfflineResponse();
      }

      throw error;
    }
  },
};

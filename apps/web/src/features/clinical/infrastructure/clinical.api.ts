import type { ApiSuccessResponse } from '@proctology-opd/shared';

import { useAuthStore } from '@/features/auth/application/auth.store';
import { httpClient } from '@/infrastructure/http/http-client';

const authHeaders = (): Record<string, string> => {
  const token = useAuthStore.getState().accessToken;
  return token ? { Authorization: `Bearer ${token}` } : {};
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
  branches: Array<{ id: string; name: string }>;
  doctors: Array<{ id: string; name: string }>;
  patients: Array<{ id: string; patientNumber: string; name: string; mobile: string }>;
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
  followUp?: FollowUp;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  startedAt: string;
  completedAt?: string;
  createdAt: string;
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
  seedDefaults: () =>
    httpClient.post<ApiSuccessResponse<{ created: number; restored: number; total: number }>, Record<string, never>>(
      '/clinical-settings/seed-defaults',
      {},
      { headers: authHeaders() },
    ),
  list: (type: SettingType, search = '', activeOnly = true) =>
    httpClient.get<ApiSuccessResponse<{ settings: ClinicalSetting[] }>>(
      `/clinical-settings/${type}?search=${encodeURIComponent(search)}&activeOnly=${activeOnly}`,
      { headers: authHeaders() },
    ),
  create: (type: SettingType, input: Partial<ClinicalSetting>) =>
    httpClient.post<ApiSuccessResponse<{ setting: ClinicalSetting }>, Partial<ClinicalSetting>>(
      `/clinical-settings/${type}`,
      input,
      { headers: authHeaders() },
    ),
  update: (type: SettingType, settingId: string, input: Partial<ClinicalSetting>) =>
    httpClient.put<ApiSuccessResponse<{ setting: ClinicalSetting }>, Partial<ClinicalSetting>>(
      `/clinical-settings/${type}/${settingId}`,
      input,
      { headers: authHeaders() },
    ),
  delete: (type: SettingType, settingId: string) =>
    httpClient.delete<ApiSuccessResponse<{ setting: ClinicalSetting }>>(
      `/clinical-settings/${type}/${settingId}`,
      { headers: authHeaders() },
    ),
};

export const patientsApi = {
  list: (search = '') =>
    httpClient.get<ApiSuccessResponse<{ patients: Patient[] }>>(`/patients?search=${encodeURIComponent(search)}`, {
      headers: authHeaders(),
    }),
  create: (input: CreatePatientInput) =>
    httpClient.post<ApiSuccessResponse<{ patient?: Patient; duplicate?: Patient; requiresConfirmation?: boolean }>, CreatePatientInput>(
      '/patients',
      input,
      { headers: authHeaders() },
    ),
  get: (patientId: string) =>
    httpClient.get<ApiSuccessResponse<{ patient: Patient; allergies: PatientAllergy[]; notes: PatientNote[]; billingSummary?: BillingSummary }>>(`/patients/${patientId}`, {
      headers: authHeaders(),
    }),
  update: (patientId: string, input: Partial<CreatePatientInput>) =>
    httpClient.put<ApiSuccessResponse<{ patient: Patient }>, Partial<CreatePatientInput>>(`/patients/${patientId}`, input, {
      headers: authHeaders(),
    }),
  addAllergy: (patientId: string, input: { allergyMasterId?: string; customName?: string; type: PatientAllergy['type']; notes?: string }) =>
    httpClient.post<ApiSuccessResponse<{ allergy: PatientAllergy }>, typeof input>(
      `/patients/${patientId}/allergies`,
      input,
      { headers: authHeaders() },
    ),
  updateAllergy: (patientId: string, allergyId: string, input: Partial<Pick<PatientAllergy, 'customName' | 'type' | 'notes' | 'isActive'>>) =>
    httpClient.put<ApiSuccessResponse<{ allergy: PatientAllergy }>, typeof input>(
      `/patients/${patientId}/allergies/${allergyId}`,
      input,
      { headers: authHeaders() },
    ),
  addNote: (patientId: string, input: { note: string }) =>
    httpClient.post<ApiSuccessResponse<{ note: PatientNote }>, typeof input>(`/patients/${patientId}/notes`, input, {
      headers: authHeaders(),
    }),
  updateNote: (patientId: string, noteId: string, input: { note?: string; isActive?: boolean }) =>
    httpClient.put<ApiSuccessResponse<{ note: PatientNote }>, typeof input>(
      `/patients/${patientId}/notes/${noteId}`,
      input,
      { headers: authHeaders() },
    ),
};

export const appointmentsApi = {
  options: () =>
    httpClient.get<ApiSuccessResponse<AppointmentOptions>>('/appointments/options', { headers: authHeaders() }),
  list: (filters: { date?: string; branchId?: string; doctorId?: string; status?: Appointment['status'] }) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      }
    });
    return httpClient.get<ApiSuccessResponse<{ appointments: Appointment[] }>>(`/appointments?${params.toString()}`, {
      headers: authHeaders(),
    });
  },
  create: (input: Omit<Appointment, 'id' | 'status'>) =>
    httpClient.post<ApiSuccessResponse<{ appointment: Appointment }>, typeof input>('/appointments', input, {
      headers: authHeaders(),
    }),
  update: (appointmentId: string, input: Partial<Omit<Appointment, 'id'>>) =>
    httpClient.put<ApiSuccessResponse<{ appointment: Appointment }>, typeof input>(`/appointments/${appointmentId}`, input, {
      headers: authHeaders(),
    }),
};

export const visitsApi = {
  listByPatient: (patientId: string) =>
    httpClient.get<ApiSuccessResponse<{ visits: Visit[] }>>(`/visits/patients/${patientId}`, { headers: authHeaders() }),
  create: (input: {
    patientId: string;
    branchId: string;
    doctorId?: string;
    appointmentId?: string;
    visitType: Visit['visitType'];
    reasonForVisit?: string;
  }) =>
    httpClient.post<ApiSuccessResponse<{ visit: Visit }>, typeof input>('/visits', input, { headers: authHeaders() }),
  get: (visitId: string) =>
    httpClient.get<ApiSuccessResponse<{ visit: Visit }>>(`/visits/${visitId}`, { headers: authHeaders() }),
  update: (visitId: string, input: Partial<Visit>) =>
    httpClient.put<ApiSuccessResponse<{ visit: Visit }>, Partial<Visit>>(`/visits/${visitId}`, input, {
      headers: authHeaders(),
    }),
  complete: (visitId: string, input: Partial<Visit>) =>
    httpClient.post<ApiSuccessResponse<{ visit: Visit }>, Partial<Visit>>(`/visits/${visitId}/complete`, input, {
      headers: authHeaders(),
    }),
};

export const billingApi = {
  listByPatient: (patientId: string) =>
    httpClient.get<ApiSuccessResponse<{ bills: Bill[]; summary: BillingSummary }>>(`/billing/patients/${patientId}`, { headers: authHeaders() }),
  create: (input: { patientId: string; visitId: string; items: Array<{ label: string; amount: number }>; discount: number; payments: Array<{ amount: number; method: string; note?: string }>; notes?: string }) =>
    httpClient.post<ApiSuccessResponse<{ bill: Bill }>, typeof input>('/billing', input, { headers: authHeaders() }),
  addPayment: (billId: string, input: { amount: number; method: string; note?: string }) =>
    httpClient.post<ApiSuccessResponse<{ bill: Bill }>, typeof input>(`/billing/${billId}/payments`, input, { headers: authHeaders() }),
};

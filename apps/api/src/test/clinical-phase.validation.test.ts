import { describe, expect, it } from 'vitest';

import { createAppointmentSchema } from '@/modules/appointments/appointment.validation';
import { clinicalSettingChanges, createClinicalSettingSchema, updateClinicalSettingSchema } from '@/modules/clinical-settings/clinical-setting.validation';
import { createPatientSchema } from '@/modules/patients/patient.validation';
import { updateVisitSchema } from '@/modules/visits/visit.validation';

const objectId = '64f0c9f9e2f4a4b4c4d4e4f4';

describe('clinical phase validation', () => {
  it('accepts patient creation without age or date of birth', () => {
    const result = createPatientSchema.safeParse({
      body: {
        firstName: 'Nikhil',
        mobile: '+91 9876543210',
        gender: 'MALE',
      },
    });

    expect(result.success).toBe(true);
  });

  it('accepts a patient when age is provided without inventing DOB', () => {
    const result = createPatientSchema.safeParse({
      body: {
        firstName: 'Nikhil',
        mobile: '+91 9876543210',
        gender: 'MALE',
        age: 32,
      },
    });

    expect(result.success).toBe(true);
  });

  it('requires simple appointment scheduling fields', () => {
    const result = createAppointmentSchema.safeParse({
      body: {
        patientId: objectId,
        branchId: objectId,
        doctorId: objectId,
        appointmentDate: '2026-09-04',
      },
    });

    expect(result.success).toBe(false);
  });

  it('requires prescription dosage, frequency and duration when a medicine row exists', () => {
    const result = updateVisitSchema.safeParse({
      body: {
        medicines: [
          {
            medicineName: 'Daflon',
            dosage: '',
            frequencyText: '',
            duration: '',
          },
        ],
      },
    });

    expect(result.success).toBe(false);
  });

  it('trims empty optional clinical setting fields', () => {
    const result = createClinicalSettingSchema.safeParse({
      body: {
        name: ' Pain ',
        description: '   ',
      },
    });

    expect(result.success).toBe(true);
    expect(result.success ? result.data.body.description : undefined).toBeUndefined();
  });
});

describe('editing clinical settings', () => {
  it('only clears explicitly blank optional fields and keeps zero values', () => {
    const { body } = updateClinicalSettingSchema.parse({
      body: { description: '  ', defaultFrequencyId: '', form: '', defaultCharge: '', displayOrder: 0 },
    });
    expect(clinicalSettingChanges(body)).toEqual({
      $set: { displayOrder: 0 },
      $unset: { description: 1, defaultFrequencyId: 1, form: 1, defaultCharge: 1 },
    });
  });

  it('preserves all other fields on status changes', () => {
    const { body } = updateClinicalSettingSchema.parse({ body: { isActive: false } });
    expect(clinicalSettingChanges(body)).toEqual({ $set: { isActive: false } });
  });
});

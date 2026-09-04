import { z } from 'zod';

import { patientGenders } from '@/modules/patients/patient.model';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/, 'Enter a valid phone number with country code');

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const optionalText = z.preprocess(trimOptional, z.string().optional());
const optionalEmail = z.preprocess(trimOptional, z.string().trim().email('Enter a valid email').optional());
const optionalProfilePhoto = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z.string().optional(),
);
const optionalPhone = z.preprocess(trimOptional, phoneSchema.optional());
const ageSchema = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : Number(value)),
  z.number().int().min(0).max(130).optional(),
);
const optionalDate = z.preprocess(trimOptional, z.string().datetime().or(z.string().date()).optional());

const patientFieldsSchema = z.object({
    firstName: z.string().trim().min(1, 'First name is required'),
    lastName: optionalText,
    mobile: phoneSchema,
    alternateMobile: optionalPhone,
    email: optionalEmail,
    gender: z.enum(patientGenders),
    dateOfBirth: optionalDate,
    age: ageSchema,
    bloodGroup: optionalText,
    occupation: optionalText,
    locality: optionalText,
    city: optionalText,
    state: optionalText,
    pincode: optionalText,
    address: optionalText,
    referredBy: optionalText,
    emergencyContactName: optionalText,
    emergencyContactPhone: optionalPhone,
    profilePhoto: optionalProfilePhoto,
    allowDuplicate: z.boolean().optional(),
  });

const patientBodySchema = patientFieldsSchema
  .refine((body) => body.age !== undefined || body.dateOfBirth !== undefined, {
    message: 'Age or date of birth is required',
    path: ['age'],
  });

export const createPatientSchema = z.object({
  body: patientBodySchema,
});

export const updatePatientSchema = z.object({
  body: patientFieldsSchema.omit({ allowDuplicate: true }).partial(),
});

export const patientIdParamsSchema = z.object({
  params: z.object({
    patientId: objectIdSchema,
  }),
});

export const patientSearchSchema = z.object({
  query: z.object({
    search: z.string().optional(),
  }),
});

export const addPatientAllergySchema = z.object({
  body: z
    .object({
      allergyMasterId: objectIdSchema.optional(),
      customName: optionalText,
      type: z.enum(['DRUG', 'FOOD', 'OTHER']),
      notes: optionalText,
    })
    .refine((body) => body.allergyMasterId || body.customName, {
      message: 'Allergy or custom allergy name is required',
      path: ['customName'],
    }),
});

export const updatePatientAllergySchema = z.object({
  params: z.object({
    patientId: objectIdSchema,
    allergyId: objectIdSchema,
  }),
  body: z.object({
    customName: optionalText,
    type: z.enum(['DRUG', 'FOOD', 'OTHER']).optional(),
    isActive: z.boolean().optional(),
    notes: optionalText,
  }),
});

export const addPatientNoteSchema = z.object({
  body: z.object({
    note: z.string().trim().min(1, 'Note is required'),
  }),
});

export const updatePatientNoteSchema = z.object({
  params: z.object({
    patientId: objectIdSchema,
    noteId: objectIdSchema,
  }),
  body: z.object({
    note: optionalText,
    isActive: z.boolean().optional(),
  }),
});

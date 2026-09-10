import { z } from 'zod';

import { visitStatuses, visitTypes } from '@/modules/visits/visit.model';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const optionalText = z.preprocess(trimOptional, z.string().optional());
const optionalNumber = z.preprocess(
  (value) => (value === '' || value === undefined || value === null ? undefined : Number(value)),
  z.number().int().min(0).optional(),
);

const selectedItemSchema = z
  .object({
    masterId: objectIdSchema.optional(),
    customText: optionalText,
    duration: optionalText,
    notes: optionalText,
    isPrimary: z.boolean().optional(),
  })
  .refine((item) => item.masterId || item.customText, {
    message: 'Select a master value or enter custom text',
    path: ['customText'],
  });

const medicineSchema = z.object({
  medicineId: objectIdSchema.optional(),
  medicineName: z.string().trim().min(1),
  strength: optionalText,
  dosage: z.string().trim().min(1),
  frequencyId: objectIdSchema.optional(),
  frequencyText: z.string().trim().min(1),
  duration: z.string().trim().min(1),
  instruction: optionalText,
});

const documentSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
  size: z.number().min(0),
  dataUrl: z.string().max(2500000),
  note: optionalText,
  capturedAt: z.string().datetime(),
});

const visitWorkspaceSchema = z.object({
  historyNotes: optionalText,
  examination: z
    .object({
      generalNotes: optionalText,
      inspectionNotes: optionalText,
      inspectionFindingIds: z.array(objectIdSchema).optional(),
      drePerformed: z.boolean().optional(),
      dreNotes: optionalText,
      dreFindingIds: z.array(objectIdSchema).optional(),
      proctoscopyPerformed: z.boolean().optional(),
      proctoscopyNotes: optionalText,
      proctoscopyFindingIds: z.array(objectIdSchema).optional(),
      diagnosisLocationId: objectIdSchema.optional(),
      diagnosisLocationNotes: optionalText,
      findings: optionalText,
      chartImageUrl: z.string().max(700000).optional(),
      chartDrawing: z.string().max(200000).optional(),
      chartSavedAt: z.string().datetime().optional(),
    })
    .optional(),
  complaints: z.array(selectedItemSchema).optional(),
  diagnoses: z.array(selectedItemSchema).optional(),
  medicines: z.array(medicineSchema).optional(),
  treatments: z.array(selectedItemSchema).optional(),
  advice: z.array(selectedItemSchema).optional(),
  allergyIds: z.array(objectIdSchema).optional(),
  documents: z.array(documentSchema).max(12).optional(),
  followUp: z
    .object({
      followUpRequired: z.boolean(),
      followUpDate: z.string().date().optional(),
      followUpAfterDays: optionalNumber,
      followUpNotes: optionalText,
    })
    .optional(),
});

export const visitIdParamsSchema = z.object({
  params: z.object({
    visitId: objectIdSchema,
  }),
});

export const patientVisitParamsSchema = z.object({
  params: z.object({
    patientId: objectIdSchema,
  }),
});

export const createVisitSchema = z.object({
  body: z.object({
    patientId: objectIdSchema,
    branchId: objectIdSchema,
    doctorId: objectIdSchema.optional(),
    appointmentId: objectIdSchema.optional(),
    visitType: z.enum(visitTypes),
    reasonForVisit: optionalText,
  }),
});

export const updateVisitSchema = z.object({
  body: visitWorkspaceSchema.extend({
    status: z.enum(visitStatuses).optional(),
  }),
});

export const completeVisitSchema = z.object({
  body: visitWorkspaceSchema.optional().default({}),
});

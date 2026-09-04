import { z } from 'zod';

import { clinicalSettingTypes } from '@/modules/clinical-settings/clinical-setting.model';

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
  z.number().min(0).optional(),
);

export const settingTypeParamsSchema = z.object({
  params: z.object({
    settingType: z.enum(clinicalSettingTypes),
  }),
  query: z.object({
    search: z.string().optional(),
    activeOnly: z.enum(['true', 'false']).optional(),
  }),
});

export const settingIdParamsSchema = z.object({
  params: z.object({
    settingType: z.enum(clinicalSettingTypes),
    settingId: objectIdSchema,
  }),
});

export const createClinicalSettingSchema = z.object({
  body: z.object({
    name: optionalText,
    description: optionalText,
    displayOrder: optionalNumber,
    allergyType: z.enum(['DRUG', 'FOOD', 'OTHER']).optional(),
    medicineName: optionalText,
    genericName: optionalText,
    strength: optionalText,
    form: z.enum(['TABLET', 'CAPSULE', 'SYRUP', 'CREAM', 'OINTMENT', 'POWDER', 'INJECTION', 'OTHER']).optional(),
    defaultDosage: optionalText,
    defaultFrequencyId: objectIdSchema.optional(),
    defaultDuration: optionalText,
    defaultInstruction: optionalText,
    advice: optionalText,
    category: optionalText,
    defaultCharge: optionalNumber,
    code: optionalText,
    complaintIds: z.array(objectIdSchema).optional(),
    diagnosisIds: z.array(objectIdSchema).optional(),
    medicines: z
      .array(
        z.object({
          medicineId: objectIdSchema,
          dosage: optionalText,
          frequencyId: objectIdSchema.optional(),
          duration: optionalText,
          instruction: optionalText,
        }),
      )
      .optional(),
    adviceIds: z.array(objectIdSchema).optional(),
    treatmentIds: z.array(objectIdSchema).optional(),
    followUpDays: optionalNumber,
  }),
});

export const updateClinicalSettingSchema = z.object({
  body: createClinicalSettingSchema.shape.body.extend({
    isActive: z.boolean().optional(),
  }),
});

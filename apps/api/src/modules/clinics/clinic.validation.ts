import { z } from 'zod';

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const optionalTrimmed = z.preprocess(trimOptional, z.string().optional());
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/, 'Enter a valid phone number with country code');
const optionalPhoneSchema = z.preprocess(trimOptional, phoneSchema.optional());
const optionalEmailSchema = z.preprocess(
  trimOptional,
  z.string().trim().email('Enter a valid email').optional(),
);

export const createClinicSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1),
    phone: phoneSchema,
    email: optionalEmailSchema,
    registrationNumber: optionalTrimmed,
    address: optionalTrimmed,
    branches: z
      .array(
        z.object({
          name: z.string().trim().min(1),
          address: z.string().trim().min(1),
          phone: optionalPhoneSchema,
        }),
      )
      .min(1),
  }),
});

export const updateClinicSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    phone: optionalPhoneSchema,
    email: optionalEmailSchema,
    registrationNumber: optionalTrimmed,
    address: optionalTrimmed,
    isActive: z.boolean().optional(),
  }),
});

export const clinicIdParamsSchema = z.object({
  params: z.object({
    clinicId: z.string().regex(/^[a-f\d]{24}$/i),
  }),
});

export const branchIdParamsSchema = z.object({
  params: z.object({
    clinicId: z.string().regex(/^[a-f\d]{24}$/i),
    branchId: z.string().regex(/^[a-f\d]{24}$/i),
  }),
});

export const createBranchSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1),
    address: z.string().trim().min(1),
    phone: optionalPhoneSchema,
  }),
});

export const updateBranchSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    address: z.string().trim().min(1).optional(),
    phone: optionalPhoneSchema,
    isActive: z.boolean().optional(),
  }),
});

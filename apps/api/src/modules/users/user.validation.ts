import { z } from 'zod';

import { clinicUserRoles, userRoles, UserRole } from '@/modules/users/user-role';

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/, 'Enter a valid phone number with country code');
const optionalPhoneSchema = z.preprocess(trimOptional, phoneSchema.optional());
const optionalEmailSchema = z.preprocess(
  trimOptional,
  z.string().trim().email('Enter a valid email').optional(),
);

export const loginSchema = z.object({
  body: z.object({
    username: z.string().trim().toLowerCase().min(1),
    password: z.string().min(1),
  }),
});

export const createUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1),
    lastName: z.string().trim().min(1),
    mobile: optionalPhoneSchema,
    email: optionalEmailSchema,
    role: z.enum(clinicUserRoles),
  }),
});

export const updateUserSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).optional(),
    lastName: z.string().trim().min(1).optional(),
    mobile: optionalPhoneSchema,
    email: optionalEmailSchema,
    role: z.enum(clinicUserRoles).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const userIdParamsSchema = z.object({
  params: z.object({
    userId: z.string().regex(/^[a-f\d]{24}$/i),
  }),
});

export const clinicUserParamsSchema = z.object({
  params: z.object({
    clinicId: z.string().regex(/^[a-f\d]{24}$/i),
    userId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  }),
});

export const changePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
      confirmNewPassword: z.string().min(8),
    })
    .refine((data) => data.newPassword === data.confirmNewPassword, {
      message: 'Passwords do not match',
      path: ['confirmNewPassword'],
    }),
});

export const roleSchema = z.enum(userRoles as [UserRole, ...UserRole[]]);

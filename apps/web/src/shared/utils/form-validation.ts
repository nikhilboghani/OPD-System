import { z } from 'zod';

const phoneRegex = /^\+[1-9]\d{0,3}\s?[0-9]{6,10}$/;

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const requiredText = (label: string) => z.string().trim().min(1, `${label} is required`);
const optionalText = z.preprocess(trimOptional, z.string().optional());
const optionalEmail = z.preprocess(trimOptional, z.string().email('Enter a valid email').optional());
const phone = (label: string) =>
  z.string().trim().regex(phoneRegex, `Enter a valid ${label.toLowerCase()} with country code`);
const optionalPhone = z.preprocess(trimOptional, phone('phone number').optional());

export const clinicBranchFormSchema = z.object({
  name: requiredText('Branch name'),
  address: requiredText('Address'),
  phone: optionalPhone,
});

export const clinicFormSchema = z.object({
  name: requiredText('Clinic name'),
  phone: phone('phone number'),
  email: optionalEmail,
  registrationNumber: optionalText,
  address: optionalText,
  branches: z.array(clinicBranchFormSchema).min(1, 'At least one branch is required'),
});

export const editClinicBranchFormSchema = clinicBranchFormSchema.extend({
  id: z.string().optional(),
  isActive: z.boolean(),
});

export const userFormSchema = z.object({
  firstName: requiredText('First name'),
  lastName: requiredText('Last name'),
  mobile: optionalPhone,
  email: optionalEmail,
  role: z.enum(['ADMIN', 'DOCTOR', 'RECEPTIONIST']),
});

export const loginFormSchema = z.object({
  username: requiredText('Username'),
  password: requiredText('Password'),
});

export const passwordRequirements = [
  { label: '8+ characters', test: (value: string) => value.length >= 8 },
  { label: 'One letter', test: (value: string) => /[a-z]/i.test(value) },
  { label: 'One number', test: (value: string) => /\d/.test(value) },
];

export const changePasswordFormSchema = z
  .object({
    currentPassword: requiredText('Current password'),
    newPassword: requiredText('New password').refine(
      (value) => passwordRequirements.every((rule) => rule.test(value)),
      'Use at least 8 characters including a letter and a number.',
    ),
    confirmNewPassword: z.string().trim().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  });

export const getZodValidationMessage = (error: z.ZodError) =>
  error.issues[0]?.message ?? 'Please check the form and try again.';

export type FieldErrors = Record<string, string>;

export const getZodFieldErrors = (error: z.ZodError): FieldErrors =>
  error.issues.reduce<FieldErrors>((errors, issue) => {
    const key = issue.path.join('.') || '_form';

    if (!errors[key]) {
      errors[key] = issue.message;
    }

    return errors;
  }, {});

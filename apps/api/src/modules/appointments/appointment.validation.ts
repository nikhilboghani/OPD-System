import { z } from 'zod';

import { appointmentStatuses } from '@/modules/appointments/appointment.model';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const trimOptional = (value: unknown) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const optionalText = z.preprocess(trimOptional, z.string().optional());

export const appointmentSearchSchema = z.object({
  query: z.object({
    date: z.string().date().optional(),
    branchId: objectIdSchema.optional(),
    doctorId: objectIdSchema.optional(),
    status: z.enum(appointmentStatuses).optional(),
  }),
});

export const appointmentIdParamsSchema = z.object({
  params: z.object({
    appointmentId: objectIdSchema,
  }),
});

export const createAppointmentSchema = z.object({
  body: z.object({
    patientId: objectIdSchema,
    branchId: objectIdSchema,
    doctorId: objectIdSchema,
    appointmentDate: z.string().date(),
    appointmentTime: z.string().trim().min(1),
    reason: optionalText,
    notes: optionalText,
  }),
});

export const updateAppointmentSchema = z.object({
  body: createAppointmentSchema.shape.body.partial().extend({
    status: z.enum(appointmentStatuses).optional(),
  }),
});

import { Router } from 'express';

import { authenticate, requireRole } from '@/modules/auth/auth.middleware';
import {
  addPatientAllergy,
  addPatientNote,
  createPatient,
  getPatientProfile,
  listPatients,
  updatePatient,
  updatePatientAllergy,
  updatePatientNote,
} from '@/modules/patients/patient.controller';
import {
  addPatientAllergySchema,
  addPatientNoteSchema,
  createPatientSchema,
  patientIdParamsSchema,
  patientSearchSchema,
  updatePatientAllergySchema,
  updatePatientNoteSchema,
  updatePatientSchema,
} from '@/modules/patients/patient.validation';
import { UserRole } from '@/modules/users/user-role';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { validate } from '@/shared/middleware/validate.middleware';

export const patientRouter = Router();

patientRouter.use(authenticate);
patientRouter.use(idempotencyMiddleware);
patientRouter.use(requireRole(UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST));

patientRouter.get('/', validate(patientSearchSchema), listPatients);
patientRouter.post('/', validate(createPatientSchema), createPatient);
patientRouter.get('/:patientId', validate(patientIdParamsSchema), getPatientProfile);
patientRouter.put('/:patientId', validate(patientIdParamsSchema.merge(updatePatientSchema)), updatePatient);
patientRouter.post('/:patientId/allergies', validate(patientIdParamsSchema.merge(addPatientAllergySchema)), addPatientAllergy);
patientRouter.put('/:patientId/allergies/:allergyId', validate(updatePatientAllergySchema), updatePatientAllergy);
patientRouter.post('/:patientId/notes', validate(patientIdParamsSchema.merge(addPatientNoteSchema)), addPatientNote);
patientRouter.put('/:patientId/notes/:noteId', validate(updatePatientNoteSchema), updatePatientNote);

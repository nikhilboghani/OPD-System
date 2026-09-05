import type { RequestHandler } from 'express';
import { Types } from 'mongoose';

import { ClinicalSettingModel } from '@/modules/clinical-settings/clinical-setting.model';
import { BillModel } from '@/modules/billing/billing.model';
import { PatientAllergyModel, type PatientAllergyDocument } from '@/modules/patients/patient-allergy.model';
import { PatientModel } from '@/modules/patients/patient.model';
import { PatientNoteModel, type PatientNoteDocument } from '@/modules/patients/patient-note.model';
import {
  assertPatientAccess,
  calculateAgeFromDob,
  generatePatientNumber,
  getActorClinicId,
  serializePatient,
  toObjectId,
} from '@/modules/patients/patient.service';
import { sendSuccess } from '@/shared/utils/api-response';

const serializeAllergy = (allergy: PatientAllergyDocument) => ({
  id: allergy._id.toString(),
  clinicId: String(allergy.clinicId),
  patientId: String(allergy.patientId),
  allergyMasterId: allergy.allergyMasterId ? String(allergy.allergyMasterId) : undefined,
  customName: allergy.customName,
  type: allergy.type,
  notes: allergy.notes,
  isActive: allergy.isActive,
  createdAt: allergy.createdAt,
  updatedAt: allergy.updatedAt,
});

const serializeNote = (note: PatientNoteDocument) => ({
  id: note._id.toString(),
  clinicId: String(note.clinicId),
  patientId: String(note.patientId),
  note: note.note,
  isActive: note.isActive,
  createdBy: String(note.createdBy),
  authorName:
    typeof note.createdBy === 'object' && note.createdBy && 'firstName' in note.createdBy
      ? `${String(note.createdBy.firstName)} ${String('lastName' in note.createdBy ? note.createdBy.lastName : '')}`.trim()
      : undefined,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt,
});

export const listPatients: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const query: Record<string, unknown> = { clinicId, isActive: true };

    if (search) {
      query.$or = [
        { firstName: new RegExp(search, 'i') },
        { lastName: new RegExp(search, 'i') },
        { mobile: new RegExp(search, 'i') },
        { patientNumber: new RegExp(search, 'i') },
      ];
    }

    const patients = await PatientModel.find(query).sort({ createdAt: -1 });
    sendSuccess(res, 200, 'Patients loaded', { patients: patients.map(serializePatient) });
  } catch (error) {
    next(error);
  }
};

export const createPatient: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const duplicate = await PatientModel.findOne({ clinicId, mobile: req.body.mobile, isActive: true });

    if (duplicate && !req.body.allowDuplicate) {
      sendSuccess(res, 200, 'Possible existing patient found', {
        duplicate: serializePatient(duplicate),
        requiresConfirmation: true,
      });
      return;
    }

    const patient = await PatientModel.create({
      ...req.body,
      clinicId: new Types.ObjectId(clinicId),
      patientNumber: await generatePatientNumber(clinicId),
      dateOfBirth: req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : undefined,
      age: req.body.dateOfBirth ? calculateAgeFromDob(req.body.dateOfBirth) : req.body.age,
      createdBy: new Types.ObjectId(req.authUser!.id),
    });

    req.log.info({ patientId: patient.id, clinicId, createdBy: req.authUser!.id }, 'patient created');
    sendSuccess(res, 201, 'Patient created', { patient: serializePatient(patient) });
  } catch (error) {
    next(error);
  }
};

export const getPatientProfile: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    const patient = await assertPatientAccess(patientId, clinicId);
    const [allergies, notes, bills] = await Promise.all([
      PatientAllergyModel.find({ clinicId, patientId: patient._id }).sort({ createdAt: -1 }),
      PatientNoteModel.find({ clinicId, patientId: patient._id, isActive: true }).sort({ createdAt: -1 }).populate('createdBy', 'firstName lastName username'),
      BillModel.find({ clinicId, patientId: patient._id }).select('total payments'),
    ]);
    const total = bills.reduce((sum, bill) => sum + bill.total, 0);
    const paid = bills.reduce((sum, bill) => sum + bill.payments.reduce((paymentSum, payment) => paymentSum + payment.amount, 0), 0);

    sendSuccess(res, 200, 'Patient profile loaded', {
      patient: serializePatient(patient),
      allergies: allergies.map(serializeAllergy),
      notes: notes.map(serializeNote),
      billingSummary: { total, paid, due: Math.max(total - paid, 0), credit: Math.max(paid - total, 0) },
    });
  } catch (error) {
    next(error);
  }
};

export const updatePatient: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    await assertPatientAccess(patientId, clinicId);

    const { profilePhoto, ...body } = req.body;
    const updateSet: Record<string, unknown> = { ...body };

    if (Object.prototype.hasOwnProperty.call(body, 'dateOfBirth')) {
      updateSet.dateOfBirth = body.dateOfBirth ? new Date(body.dateOfBirth) : body.dateOfBirth;
      updateSet.age = body.dateOfBirth ? calculateAgeFromDob(body.dateOfBirth) : body.age;
    }

    if (profilePhoto !== undefined && profilePhoto !== '') {
      updateSet.profilePhoto = profilePhoto;
    }

    const patient = await PatientModel.findOneAndUpdate(
      { _id: patientId, clinicId },
      profilePhoto === '' ? { $set: updateSet, $unset: { profilePhoto: '' } } : updateSet,
      { new: true, runValidators: true },
    );

    req.log.info({ patientId, clinicId }, 'patient updated');
    sendSuccess(res, 200, 'Patient updated', { patient: patient ? serializePatient(patient) : null });
  } catch (error) {
    next(error);
  }
};

export const addPatientAllergy: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    const patient = await assertPatientAccess(patientId, clinicId);

    if (req.body.allergyMasterId) {
      await ClinicalSettingModel.findOne({
        _id: req.body.allergyMasterId,
        clinicId,
        type: 'ALLERGY',
        isActive: true,
      });
    }

    const allergy = await PatientAllergyModel.create({
      ...req.body,
      clinicId: toObjectId(clinicId),
      patientId: patient._id,
      allergyMasterId: req.body.allergyMasterId ? toObjectId(req.body.allergyMasterId) : undefined,
      createdBy: toObjectId(req.authUser!.id),
    });

    req.log.info({ patientId: patient.id, allergyId: allergy.id, clinicId }, 'patient allergy added');
    sendSuccess(res, 201, 'Patient allergy added', { allergy: serializeAllergy(allergy) });
  } catch (error) {
    next(error);
  }
};

export const updatePatientAllergy: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    await assertPatientAccess(patientId, clinicId);
    const allergy = await PatientAllergyModel.findOneAndUpdate(
      { _id: req.params.allergyId, patientId, clinicId },
      req.body,
      { new: true, runValidators: true },
    );

    req.log.info({ patientId, allergyId: req.params.allergyId, clinicId }, 'patient allergy updated');
    sendSuccess(res, 200, 'Patient allergy updated', { allergy: allergy ? serializeAllergy(allergy) : null });
  } catch (error) {
    next(error);
  }
};

export const addPatientNote: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    const patient = await assertPatientAccess(patientId, clinicId);

    const note = await PatientNoteModel.create({
      clinicId: toObjectId(clinicId),
      patientId: patient._id,
      note: req.body.note,
      createdBy: toObjectId(req.authUser!.id),
    });

    req.log.info({ patientId: patient.id, noteId: note.id, clinicId }, 'patient note added');
    sendSuccess(res, 201, 'Patient note added', { note: serializeNote(note) });
  } catch (error) {
    next(error);
  }
};

export const updatePatientNote: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    await assertPatientAccess(patientId, clinicId);

    const note = await PatientNoteModel.findOneAndUpdate(
      { _id: req.params.noteId, patientId, clinicId },
      req.body,
      { new: true, runValidators: true },
    );

    sendSuccess(res, 200, 'Patient note updated', { note: note ? serializeNote(note) : null });
  } catch (error) {
    next(error);
  }
};

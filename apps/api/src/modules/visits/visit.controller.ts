import type { RequestHandler } from 'express';

import { AppointmentModel } from '@/modules/appointments/appointment.model';
import {
  assertBranchInClinic,
  assertPatientAccess,
  getActorClinicId,
  resolveDoctorId,
  toObjectId,
} from '@/modules/patients/patient.service';
import { VisitModel, type VisitDocument } from '@/modules/visits/visit.model';
import { AppError } from '@/shared/errors/AppError';
import { sendSuccess } from '@/shared/utils/api-response';

const serializeVisit = (visit: VisitDocument) => ({
  id: visit._id.toString(),
  clinicId: String(visit.clinicId),
  branchId: String(visit.branchId),
  patientId: String(visit.patientId),
  doctorId: String(visit.doctorId),
  appointmentId: visit.appointmentId ? String(visit.appointmentId) : undefined,
  visitNumber: visit.visitNumber,
  visitType: visit.visitType,
  reasonForVisit: visit.reasonForVisit,
  historyNotes: visit.historyNotes,
  examination: visit.examination,
  complaints: visit.complaints ?? [],
  diagnoses: visit.diagnoses ?? [],
  medicines: visit.medicines ?? [],
  treatments: visit.treatments ?? [],
  advice: visit.advice ?? [],
  allergyIds: visit.allergyIds?.map(String) ?? [],
  documents: visit.documents ?? [],
  followUp: visit.followUp,
  status: visit.status,
  startedAt: visit.startedAt,
  completedAt: visit.completedAt,
  createdAt: visit.createdAt,
  updatedAt: visit.updatedAt,
});

const generateVisitNumber = async (clinicId: string) => {
  const count = await VisitModel.countDocuments({ clinicId });
  return `V-${String(count + 1).padStart(6, '0')}`;
};

const normalizeWorkspaceBody = (body: Record<string, unknown>, chartSavedBy?: string) => ({
  ...body,
  documents: Array.isArray(body.documents)
    ? body.documents.map((document) =>
        typeof document === 'object' && document !== null
          ? {
              ...(document as Record<string, unknown>),
              uploadedBy: chartSavedBy ? toObjectId(chartSavedBy) : undefined,
              capturedAt:
                typeof (document as Record<string, unknown>).capturedAt === 'string'
                  ? new Date((document as Record<string, unknown>).capturedAt as string)
                  : (document as Record<string, unknown>).capturedAt,
            }
          : document,
      )
    : body.documents,
  examination:
    typeof body.examination === 'object' && body.examination !== null
      ? {
          ...(body.examination as Record<string, unknown>),
          ...(typeof (body.examination as Record<string, unknown>).chartDrawing === 'string'
            ? { chartSavedAt: new Date(), chartSavedBy }
            : {}),
        }
      : body.examination,
  followUp:
    typeof body.followUp === 'object' && body.followUp !== null
      ? {
          ...(body.followUp as Record<string, unknown>),
          followUpDate:
            typeof (body.followUp as Record<string, unknown>).followUpDate === 'string'
              ? new Date(`${(body.followUp as Record<string, unknown>).followUpDate}T00:00:00.000Z`)
              : (body.followUp as Record<string, unknown>).followUpDate,
        }
      : body.followUp,
});

export const listPatientVisits: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const patientId = String(req.params.patientId);
    await assertPatientAccess(patientId, clinicId);
    const visits = await VisitModel.find({ clinicId, patientId }).sort({ createdAt: -1 });

    sendSuccess(res, 200, 'Visits loaded', { visits: visits.map(serializeVisit) });
  } catch (error) {
    next(error);
  }
};

export const createVisit: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    await Promise.all([
      assertPatientAccess(req.body.patientId, clinicId),
      assertBranchInClinic(req.body.branchId, clinicId),
    ]);
    const doctorId = await resolveDoctorId(req.authUser!, clinicId, req.body.doctorId);

    if (req.body.appointmentId) {
      const appointment = await AppointmentModel.findOne({
        _id: req.body.appointmentId,
        clinicId,
        patientId: req.body.patientId,
        branchId: req.body.branchId,
        doctorId,
      });

      if (!appointment) {
        throw new AppError('Appointment does not match this visit', 400, 'INVALID_APPOINTMENT');
      }
    }

    const visit = await VisitModel.create({
      ...req.body,
      clinicId: toObjectId(clinicId),
      patientId: toObjectId(req.body.patientId),
      branchId: toObjectId(req.body.branchId),
      doctorId: toObjectId(doctorId),
      appointmentId: req.body.appointmentId ? toObjectId(req.body.appointmentId) : undefined,
      visitNumber: await generateVisitNumber(clinicId),
      createdBy: toObjectId(req.authUser!.id),
    });

    req.log.info({ visitId: visit.id, patientId: req.body.patientId, clinicId }, 'visit created');
    sendSuccess(res, 201, 'Visit started', { visit: serializeVisit(visit) });
  } catch (error) {
    next(error);
  }
};

export const getVisit: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const visit = await VisitModel.findOne({ _id: req.params.visitId, clinicId });

    if (!visit) {
      throw new AppError('Visit not found', 404, 'VISIT_NOT_FOUND');
    }

    sendSuccess(res, 200, 'Visit loaded', { visit: serializeVisit(visit) });
  } catch (error) {
    next(error);
  }
};

export const updateVisit: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const visit = await VisitModel.findOne({ _id: req.params.visitId, clinicId });

    if (!visit) {
      throw new AppError('Visit not found', 404, 'VISIT_NOT_FOUND');
    }

    const isDocumentOnlyUpdate = Object.keys(req.body).every((key) => key === 'documents');
    if (visit.status === 'COMPLETED' && !isDocumentOnlyUpdate) {
      throw new AppError('Completed visits cannot be edited', 409, 'VISIT_COMPLETED');
    }

    Object.assign(visit, normalizeWorkspaceBody(req.body, req.authUser!.id));
    await visit.save();

    req.log.info({ visitId: visit.id, clinicId }, 'visit updated');
    sendSuccess(res, 200, 'Visit saved', { visit: serializeVisit(visit) });
  } catch (error) {
    next(error);
  }
};

export const completeVisit: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const visit = await VisitModel.findOne({ _id: req.params.visitId, clinicId });

    if (!visit) {
      throw new AppError('Visit not found', 404, 'VISIT_NOT_FOUND');
    }

    if (visit.status === 'COMPLETED') {
      throw new AppError('Visit is already completed', 409, 'VISIT_COMPLETED');
    }

    Object.assign(visit, normalizeWorkspaceBody(req.body, req.authUser!.id));
    visit.status = 'COMPLETED';
    visit.completedAt = new Date();
    await visit.save();

    if (visit.appointmentId) {
      await AppointmentModel.findOneAndUpdate(
        { _id: visit.appointmentId, clinicId },
        { status: 'COMPLETED' },
        { new: true },
      );
    }

    req.log.info({ visitId: visit.id, clinicId }, 'visit completed');
    sendSuccess(res, 200, 'Visit completed', { visit: serializeVisit(visit) });
  } catch (error) {
    next(error);
  }
};

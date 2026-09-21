import type { RequestHandler } from 'express';

import { AppointmentModel, type AppointmentDocument } from '@/modules/appointments/appointment.model';
import { BranchModel } from '@/modules/clinics/branch.model';
import { ClinicModel } from '@/modules/clinics/clinic.model';
import {
  assertBranchInClinic,
  assertDoctorInClinic,
  assertPatientAccess,
  getActorClinicId,
  toObjectId,
} from '@/modules/patients/patient.service';
import { PatientModel } from '@/modules/patients/patient.model';
import { UserModel } from '@/modules/users/user.model';
import { UserRole } from '@/modules/users/user-role';
import { sendSuccess } from '@/shared/utils/api-response';

export const serializeAppointment = (appointment: AppointmentDocument) => ({
  id: appointment._id.toString(),
  clinicId: String(appointment.clinicId),
  branchId: String(appointment.branchId),
  patientId: String(appointment.patientId),
  doctorId: String(appointment.doctorId),
  appointmentDate: appointment.appointmentDate,
  appointmentTime: appointment.appointmentTime,
  reason: appointment.reason,
  notes: appointment.notes,
  status: appointment.status,
  createdAt: appointment.createdAt,
  updatedAt: appointment.updatedAt,
});

const dateRange = (date: string) => {
  const start = new Date(`${date}T00:00:00.000Z`);
  const end = new Date(`${date}T23:59:59.999Z`);
  return { $gte: start, $lte: end };
};

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export const getAppointmentOptions: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const [clinic, branches, doctors, patients] = await Promise.all([
      ClinicModel.findById(clinicId),
      BranchModel.find({ clinicId, isActive: true }).sort({ name: 1 }),
      UserModel.find({ clinicId, role: UserRole.DOCTOR, isActive: true }).sort({ firstName: 1 }),
      PatientModel.find({ clinicId, isActive: true }).sort({ createdAt: -1 }).limit(50),
    ]);

    sendSuccess(res, 200, 'Appointment options loaded', {
      clinic: clinic
        ? {
            id: clinic._id.toString(),
            name: clinic.name,
            phone: clinic.phone,
            email: clinic.email,
            registrationNumber: clinic.registrationNumber,
            address: clinic.address,
          }
        : null,
      branches: branches.map((branch) => ({
        id: branch._id.toString(),
        name: branch.name,
        phone: branch.phone,
        address: branch.address,
      })),
      doctors: doctors.map((doctor) => ({
        id: doctor._id.toString(),
        name: `${doctor.firstName} ${doctor.lastName}`,
      })),
      patients: patients.map((patient) => ({
        id: patient._id.toString(),
        patientNumber: patient.patientNumber,
        name: `${patient.firstName} ${patient.lastName ?? ''}`.trim(),
        mobile: patient.mobile,
      })),
    });
  } catch (error) {
    next(error);
  }
};

export const listAppointments: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const date = typeof req.query.date === 'string' ? req.query.date : todayIsoDate();
    const query: Record<string, unknown> = {
      clinicId,
      appointmentDate: dateRange(date),
    };

    if (typeof req.query.branchId === 'string') {
      query.branchId = req.query.branchId;
    }

    if (typeof req.query.doctorId === 'string') {
      query.doctorId = req.query.doctorId;
    }

    if (typeof req.query.status === 'string') {
      query.status = req.query.status;
    }

    const appointments = await AppointmentModel.find(query).sort({ appointmentDate: 1, appointmentTime: 1 });
    sendSuccess(res, 200, 'Appointments loaded', { appointments: appointments.map(serializeAppointment) });
  } catch (error) {
    next(error);
  }
};

export const createAppointment: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    await Promise.all([
      assertPatientAccess(req.body.patientId, clinicId),
      assertBranchInClinic(req.body.branchId, clinicId),
      assertDoctorInClinic(req.body.doctorId, clinicId),
    ]);

    const appointment = await AppointmentModel.create({
      ...req.body,
      clinicId: toObjectId(clinicId),
      branchId: toObjectId(req.body.branchId),
      patientId: toObjectId(req.body.patientId),
      doctorId: toObjectId(req.body.doctorId),
      appointmentDate: new Date(`${req.body.appointmentDate}T00:00:00.000Z`),
      createdBy: toObjectId(req.authUser!.id),
    });

    req.log.info({ appointmentId: appointment.id, clinicId }, 'appointment created');
    sendSuccess(res, 201, 'Appointment created', { appointment: serializeAppointment(appointment) });
  } catch (error) {
    next(error);
  }
};

export const updateAppointment: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getActorClinicId(req.authUser!);
    const existing = await AppointmentModel.findOne({ _id: req.params.appointmentId, clinicId });

    if (req.body.patientId) {
      await assertPatientAccess(req.body.patientId, clinicId);
    }

    if (req.body.branchId) {
      await assertBranchInClinic(req.body.branchId, clinicId);
    }

    if (req.body.doctorId) {
      await assertDoctorInClinic(req.body.doctorId, clinicId);
    }

    const appointment = await AppointmentModel.findOneAndUpdate(
      { _id: req.params.appointmentId, clinicId },
      {
        ...req.body,
        patientId: req.body.patientId ? toObjectId(req.body.patientId) : existing?.patientId,
        branchId: req.body.branchId ? toObjectId(req.body.branchId) : existing?.branchId,
        doctorId: req.body.doctorId ? toObjectId(req.body.doctorId) : existing?.doctorId,
        appointmentDate: req.body.appointmentDate
          ? new Date(`${req.body.appointmentDate}T00:00:00.000Z`)
          : existing?.appointmentDate,
      },
      { new: true, runValidators: true },
    );

    req.log.info({ appointmentId: req.params.appointmentId, clinicId }, 'appointment updated');
    sendSuccess(res, 200, 'Appointment updated', { appointment: appointment ? serializeAppointment(appointment) : null });
  } catch (error) {
    next(error);
  }
};

import { Types } from 'mongoose';

import { BranchModel } from '@/modules/clinics/branch.model';
import { PatientModel, type PatientDocument } from '@/modules/patients/patient.model';
import { UserModel } from '@/modules/users/user.model';
import { UserRole } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';

type ClinicActor = {
  id?: string;
  _id?: unknown;
  clinicId?: unknown;
  role: string;
};

export const getActorClinicId = (actor: ClinicActor) => {
  const clinicId = actor.clinicId?.toString();

  if (!clinicId || actor.role === UserRole.SUPER_ADMIN) {
    throw new AppError('Clinic context is required', 400, 'CLINIC_CONTEXT_REQUIRED');
  }

  return clinicId;
};

export const assertPatientAccess = async (patientId: string, clinicId: string) => {
  const patient = await PatientModel.findOne({ _id: patientId, clinicId });

  if (!patient) {
    throw new AppError('Patient not found', 404, 'PATIENT_NOT_FOUND');
  }

  return patient;
};

export const assertBranchInClinic = async (branchId: string, clinicId: string) => {
  const branch = await BranchModel.findOne({ _id: branchId, clinicId, isActive: true });

  if (!branch) {
    throw new AppError('Branch does not belong to this clinic', 400, 'INVALID_BRANCH');
  }

  return branch;
};

export const assertDoctorInClinic = async (doctorId: string, clinicId: string) => {
  const doctor = await UserModel.findOne({ _id: doctorId, clinicId, role: UserRole.DOCTOR, isActive: true });

  if (!doctor) {
    throw new AppError('Doctor does not belong to this clinic', 400, 'INVALID_DOCTOR');
  }

  return doctor;
};

export const resolveDoctorId = async (actor: ClinicActor, clinicId: string, doctorId?: string) => {
  if (actor.role === UserRole.DOCTOR) {
    const actorId = actor.id ?? actor._id?.toString();

    if (!actorId) {
      throw new AppError('Doctor is required', 400, 'DOCTOR_REQUIRED');
    }

    return actorId;
  }

  if (!doctorId) {
    throw new AppError('Doctor is required', 400, 'DOCTOR_REQUIRED');
  }

  await assertDoctorInClinic(doctorId, clinicId);
  return doctorId;
};

export const generatePatientNumber = async (clinicId: string) => {
  const count = await PatientModel.countDocuments({ clinicId });
  return `PT-${String(count + 1).padStart(6, '0')}`;
};

export const calculateAgeFromDob = (dateOfBirth?: string | Date) => {
  if (!dateOfBirth) {
    return undefined;
  }

  const dob = new Date(dateOfBirth);

  if (Number.isNaN(dob.getTime())) {
    return undefined;
  }

  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }

  return age;
};

export const serializePatient = (patient: PatientDocument) => ({
  id: patient._id.toString(),
  clinicId: String(patient.clinicId),
  patientNumber: patient.patientNumber,
  firstName: patient.firstName,
  lastName: patient.lastName,
  mobile: patient.mobile,
  alternateMobile: patient.alternateMobile,
  email: patient.email,
  gender: patient.gender,
  dateOfBirth: patient.dateOfBirth,
  age: patient.age ?? calculateAgeFromDob(patient.dateOfBirth),
  bloodGroup: patient.bloodGroup,
  occupation: patient.occupation,
  locality: patient.locality,
  city: patient.city,
  state: patient.state,
  pincode: patient.pincode,
  address: patient.address,
  referredBy: patient.referredBy,
  emergencyContactName: patient.emergencyContactName,
  emergencyContactPhone: patient.emergencyContactPhone,
  profilePhoto: patient.profilePhoto,
  isActive: patient.isActive,
  createdAt: patient.createdAt,
  updatedAt: patient.updatedAt,
});

export const toObjectId = (id: string) => new Types.ObjectId(id);

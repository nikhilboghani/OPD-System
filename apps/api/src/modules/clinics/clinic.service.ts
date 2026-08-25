import mongoose from 'mongoose';

import { logger } from '@/config/logger';
import { BranchModel } from '@/modules/clinics/branch.model';
import { ClinicModel } from '@/modules/clinics/clinic.model';
import { AppError } from '@/shared/errors/AppError';

type CreateClinicInput = {
  name: string;
  phone: string;
  email?: string;
  registrationNumber?: string;
  address?: string;
  branches: Array<{
    name: string;
    phone?: string;
    address: string;
  }>;
  createdBy: string;
};

export const createClinicWithBranches = async (input: CreateClinicInput) => {
  const session = await mongoose.startSession();

  try {
    if (mongoose.connection.readyState === 1) {
      const result = await session.withTransaction(async () => {
        const createdClinics = await ClinicModel.create(
          [
            {
              name: input.name,
              phone: input.phone,
              email: input.email,
              registrationNumber: input.registrationNumber,
              address: input.address,
              createdBy: input.createdBy,
            },
          ],
          { session },
        );
        const clinic = createdClinics[0];

        if (!clinic) {
          throw new AppError('Clinic could not be created', 500, 'CLINIC_CREATE_FAILED');
        }

        const branches = await BranchModel.create(
          input.branches.map((branch) => ({
            ...branch,
            clinicId: clinic._id,
          })),
          { session },
        );

        return { clinic, branches };
      });

      logger.info({ clinicId: result.clinic.id, createdBy: input.createdBy }, 'clinic created');
      return result;
    }

    throw new Error('MongoDB is not connected');
  } catch (error) {
    logger.warn({ err: error, createdBy: input.createdBy }, 'clinic transaction failed');

    if (String(error).includes('Transaction numbers')) {
      const clinic = await ClinicModel.create({
        name: input.name,
        phone: input.phone,
        email: input.email,
        registrationNumber: input.registrationNumber,
        address: input.address,
        createdBy: input.createdBy,
      });

      try {
        const branches = await BranchModel.insertMany(
          input.branches.map((branch) => ({ ...branch, clinicId: clinic._id })),
        );

        logger.info({ clinicId: clinic.id, createdBy: input.createdBy }, 'clinic created');
        return { clinic, branches };
      } catch (branchError) {
        await ClinicModel.findByIdAndDelete(clinic._id);
        logger.warn({ err: branchError, clinicId: clinic.id }, 'clinic onboarding rolled back');
        throw branchError;
      }
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

export const findActiveClinicOrThrow = async (clinicId: string) => {
  const clinic = await ClinicModel.findOne({ _id: clinicId, isActive: true });

  if (!clinic) {
    throw new AppError('Clinic not found or inactive', 404, 'CLINIC_NOT_FOUND');
  }

  return clinic;
};

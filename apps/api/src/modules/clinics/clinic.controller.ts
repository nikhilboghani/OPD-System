import type { RequestHandler } from 'express';

import { BranchModel, type BranchDocument } from '@/modules/clinics/branch.model';
import { ClinicModel, type ClinicDocument } from '@/modules/clinics/clinic.model';
import { createClinicWithBranches, findActiveClinicOrThrow } from '@/modules/clinics/clinic.service';
import { UserModel } from '@/modules/users/user.model';
import { sendSuccess } from '@/shared/utils/api-response';

const serializeClinic = (clinic: ClinicDocument, counts?: { branchCount?: number; userCount?: number }) => ({
  id: clinic._id.toString(),
  name: clinic.name,
  phone: clinic.phone,
  email: clinic.email,
  registrationNumber: clinic.registrationNumber,
  address: clinic.address,
  isActive: clinic.isActive,
  branchCount: counts?.branchCount ?? 0,
  userCount: counts?.userCount ?? 0,
});

const serializeBranch = (branch: BranchDocument) => ({
  id: branch._id.toString(),
  clinicId: String(branch.clinicId),
  name: branch.name,
  phone: branch.phone,
  address: branch.address,
  isActive: branch.isActive,
});

export const listClinics: RequestHandler = async (_req, res, next) => {
  try {
    const clinics = await ClinicModel.find().sort({ createdAt: -1 });
    const clinicIds = clinics.map((clinic) => clinic._id);
    const [branchCounts, userCounts] = await Promise.all([
      BranchModel.aggregate<{ _id: unknown; count: number }>([
        { $match: { clinicId: { $in: clinicIds } } },
        { $group: { _id: '$clinicId', count: { $sum: 1 } } },
      ]),
      UserModel.aggregate<{ _id: unknown; count: number }>([
        { $match: { clinicId: { $in: clinicIds } } },
        { $group: { _id: '$clinicId', count: { $sum: 1 } } },
      ]),
    ]);
    const branchCountByClinic = new Map(branchCounts.map((item) => [String(item._id), item.count]));
    const userCountByClinic = new Map(userCounts.map((item) => [String(item._id), item.count]));

    sendSuccess(res, 200, 'Clinics loaded', {
      clinics: clinics.map((clinic) =>
        serializeClinic(clinic, {
          branchCount: branchCountByClinic.get(clinic._id.toString()) ?? 0,
          userCount: userCountByClinic.get(clinic._id.toString()) ?? 0,
        }),
      ),
    });
  } catch (error) {
    next(error);
  }
};

export const createClinic: RequestHandler = async (req, res, next) => {
  try {
    const result = await createClinicWithBranches({ ...req.body, createdBy: req.authUser!.id });

    sendSuccess(res, 201, 'Clinic created', {
      clinic: serializeClinic(result.clinic),
      branches: result.branches.map(serializeBranch),
    });
  } catch (error) {
    next(error);
  }
};

export const getClinic: RequestHandler = async (req, res, next) => {
  try {
    const clinic = await ClinicModel.findById(req.params.clinicId);
    const branches = await BranchModel.find({ clinicId: req.params.clinicId }).sort({ createdAt: 1 });

    sendSuccess(res, 200, 'Clinic loaded', {
      clinic: clinic ? serializeClinic(clinic) : null,
      branches: branches.map(serializeBranch),
    });
  } catch (error) {
    next(error);
  }
};

export const updateClinic: RequestHandler = async (req, res, next) => {
  try {
    const clinic = await ClinicModel.findByIdAndUpdate(req.params.clinicId, req.body, {
      new: true,
      runValidators: true,
    });

    sendSuccess(res, 200, 'Clinic updated', { clinic: clinic ? serializeClinic(clinic) : null });
  } catch (error) {
    next(error);
  }
};

export const addBranch: RequestHandler = async (req, res, next) => {
  try {
    const clinic = await findActiveClinicOrThrow(String(req.params.clinicId));
    const branch = await BranchModel.create({ ...req.body, clinicId: clinic._id });

    sendSuccess(res, 201, 'Branch created', { branch: serializeBranch(branch) });
  } catch (error) {
    next(error);
  }
};

export const updateBranch: RequestHandler = async (req, res, next) => {
  try {
    const branch = await BranchModel.findOneAndUpdate(
      { _id: req.params.branchId, clinicId: req.params.clinicId },
      req.body,
      { new: true, runValidators: true },
    );

    sendSuccess(res, 200, 'Branch updated', { branch: branch ? serializeBranch(branch) : null });
  } catch (error) {
    next(error);
  }
};

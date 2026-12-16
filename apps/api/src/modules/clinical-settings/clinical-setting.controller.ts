import { clinicalSettingChanges } from '@/modules/clinical-settings/clinical-setting.validation';
import type { RequestHandler } from 'express';
import { Types } from 'mongoose';

import {
  ClinicalSettingModel,
  type ClinicalSettingDocument,
  type ClinicalSettingType,
} from '@/modules/clinical-settings/clinical-setting.model';
import { seedDefaultClinicalSettings as seedDefaults } from '@/modules/clinical-settings/clinical-setting.defaults';
import { UserRole } from '@/modules/users/user-role';
import { AppError } from '@/shared/errors/AppError';
import { sendSuccess } from '@/shared/utils/api-response';

const getClinicId = (req: Parameters<RequestHandler>[0]) => {
  const clinicId = req.authUser?.clinicId?.toString();

  if (!clinicId || req.authUser?.role === UserRole.SUPER_ADMIN) {
    throw new AppError('Clinic context is required', 400, 'CLINIC_CONTEXT_REQUIRED');
  }

  return clinicId;
};

const serializeClinicalSetting = (setting: ClinicalSettingDocument) => ({
  id: setting._id.toString(),
  clinicId: String(setting.clinicId),
  type: setting.type,
  name: setting.name,
  description: setting.description,
  displayOrder: setting.displayOrder,
  allergyType: setting.allergyType,
  medicineName: setting.medicineName,
  genericName: setting.genericName,
  strength: setting.strength,
  form: setting.form,
  defaultDosage: setting.defaultDosage,
  defaultFrequencyId: setting.defaultFrequencyId ? String(setting.defaultFrequencyId) : undefined,
  defaultDuration: setting.defaultDuration,
  defaultInstruction: setting.defaultInstruction,
  advice: setting.advice,
  category: setting.category,
  defaultCharge: setting.defaultCharge,
  code: setting.code,
  complaintIds: setting.complaintIds?.map(String) ?? [],
  diagnosisIds: setting.diagnosisIds?.map(String) ?? [],
  medicines:
    setting.medicines?.map((medicine) => ({
      medicineId: String(medicine.medicineId),
      dosage: medicine.dosage,
      frequencyId: medicine.frequencyId ? String(medicine.frequencyId) : undefined,
      duration: medicine.duration,
      instruction: medicine.instruction,
    })) ?? [],
  adviceIds: setting.adviceIds?.map(String) ?? [],
  treatmentIds: setting.treatmentIds?.map(String) ?? [],
  followUpDays: setting.followUpDays,
  isActive: setting.isActive,
  createdAt: setting.createdAt,
  updatedAt: setting.updatedAt,
});

const searchableFieldsByType: Record<ClinicalSettingType, string[]> = {
  COMPLAINT: ['name', 'description'],
  DIAGNOSIS: ['name', 'description'],
  ALLERGY: ['name'],
  MEDICINE: ['medicineName', 'genericName', 'strength'],
  ADVICE: ['advice', 'category'],
  TREATMENT: ['name', 'description'],
  EXAMINATION_INSPECTION: ['name', 'description'],
  EXAMINATION_DRE: ['name', 'description'],
  EXAMINATION_PROCTOSCOPY: ['name', 'description'],
  EXAMINATION_LOCATION: ['name', 'description'],
  FREQUENCY: ['code', 'description'],
  PRESET: ['name', 'description'],
};

const primaryFieldByType: Record<ClinicalSettingType, string> = {
  COMPLAINT: 'name',
  DIAGNOSIS: 'name',
  ALLERGY: 'name',
  MEDICINE: 'medicineName',
  ADVICE: 'advice',
  TREATMENT: 'name',
  EXAMINATION_INSPECTION: 'name',
  EXAMINATION_DRE: 'name',
  EXAMINATION_PROCTOSCOPY: 'name',
  EXAMINATION_LOCATION: 'name',
  FREQUENCY: 'code',
  PRESET: 'name',
};

const assertPrimaryField = (type: ClinicalSettingType, body: Record<string, unknown>) => {
  const field = primaryFieldByType[type];

  if (typeof body[field] !== 'string' || body[field].trim().length === 0) {
    throw new AppError(`${field} is required`, 400, 'VALIDATION_ERROR');
  }
};

export const listClinicalSettings: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getClinicId(req);
    const settingType = req.params.settingType as ClinicalSettingType;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const activeOnly = req.query.activeOnly !== 'false';
    const query: Record<string, unknown> = {
      clinicId,
      type: settingType,
    };

    if (activeOnly) {
      query.isActive = true;
    }

    if (search) {
      query.$or = searchableFieldsByType[settingType].map((field) => ({
        [field]: new RegExp(search, 'i'),
      }));
    }

    const settings = await ClinicalSettingModel.find(query).sort({ displayOrder: 1, createdAt: -1 });

    sendSuccess(res, 200, 'Clinical settings loaded', { settings: settings.map(serializeClinicalSetting) });
  } catch (error) {
    next(error);
  }
};

export const createClinicalSetting: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getClinicId(req);
    const settingType = req.params.settingType as ClinicalSettingType;
    assertPrimaryField(settingType, req.body);

    const setting = await ClinicalSettingModel.create({
      ...req.body,
      clinicId: new Types.ObjectId(clinicId),
      type: settingType,
      createdBy: new Types.ObjectId(req.authUser!.id),
    });

    req.log.info({ settingId: setting.id, type: settingType, clinicId }, 'clinical setting created');
    sendSuccess(res, 201, 'Clinical setting created', { setting: serializeClinicalSetting(setting) });
  } catch (error) {
    next(error);
  }
};

export const updateClinicalSetting: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getClinicId(req);
    const settingType = req.params.settingType as ClinicalSettingType;
    const setting = await ClinicalSettingModel.findOneAndUpdate(
      { _id: req.params.settingId, clinicId, type: settingType },
      clinicalSettingChanges(req.body),
      { new: true, runValidators: true },
    );

    if (!setting) {
      throw new AppError('Clinical setting not found', 404, 'CLINICAL_SETTING_NOT_FOUND');
    }

    req.log.info({ settingId: setting.id, type: settingType, clinicId }, 'clinical setting updated');
    sendSuccess(res, 200, 'Clinical setting updated', { setting: serializeClinicalSetting(setting) });
  } catch (error) {
    next(error);
  }
};

export const deleteClinicalSetting: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getClinicId(req);
    const settingType = req.params.settingType as ClinicalSettingType;
    const setting = await ClinicalSettingModel.findOneAndUpdate(
      { _id: req.params.settingId, clinicId, type: settingType },
      { isActive: false },
      { new: true, runValidators: true },
    );

    if (!setting) {
      throw new AppError('Clinical setting not found', 404, 'CLINICAL_SETTING_NOT_FOUND');
    }

    req.log.info({ settingId: setting.id, type: settingType, clinicId }, 'clinical setting deleted');
    sendSuccess(res, 200, 'Clinical setting deleted', { setting: serializeClinicalSetting(setting) });
  } catch (error) {
    next(error);
  }
};

export const seedDefaultClinicalSettings: RequestHandler = async (req, res, next) => {
  try {
    const clinicId = getClinicId(req);
    const result = await seedDefaults({ clinicId, createdBy: req.authUser!.id });

    req.log.info({ clinicId, ...result }, 'default clinical settings seeded');
    sendSuccess(res, 200, 'Default clinical settings applied', result);
  } catch (error) {
    next(error);
  }
};

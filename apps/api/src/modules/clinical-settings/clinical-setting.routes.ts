import { Router } from 'express';

import { authenticate } from '@/modules/auth/auth.middleware';
import {
  createClinicalSetting,
  deleteClinicalSetting,
  listClinicalSettings,
  seedDefaultClinicalSettings,
  updateClinicalSetting,
} from '@/modules/clinical-settings/clinical-setting.controller';
import {
  createClinicalSettingSchema,
  settingIdParamsSchema,
  settingTypeParamsSchema,
  updateClinicalSettingSchema,
} from '@/modules/clinical-settings/clinical-setting.validation';
import { idempotencyMiddleware } from '@/modules/sync/idempotency.middleware';
import { validate } from '@/shared/middleware/validate.middleware';

export const clinicalSettingRouter = Router();

clinicalSettingRouter.use(authenticate);
clinicalSettingRouter.use(idempotencyMiddleware);

clinicalSettingRouter.post('/seed-defaults', seedDefaultClinicalSettings);
clinicalSettingRouter.get('/:settingType', validate(settingTypeParamsSchema), listClinicalSettings);
clinicalSettingRouter.post(
  '/:settingType',
  validate(settingTypeParamsSchema.merge(createClinicalSettingSchema)),
  createClinicalSetting,
);
clinicalSettingRouter.put(
  '/:settingType/:settingId',
  validate(settingIdParamsSchema.merge(updateClinicalSettingSchema)),
  updateClinicalSetting,
);
clinicalSettingRouter.delete(
  '/:settingType/:settingId',
  validate(settingIdParamsSchema),
  deleteClinicalSetting,
);

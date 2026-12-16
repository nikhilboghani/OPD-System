import type { ClinicalSetting } from '../infrastructure/clinical.api';

export const clinicalItemText = (
  items: Array<{ customText?: string; masterId?: string }> | undefined,
  settings: ClinicalSetting[] = [],
) =>
  items
    ?.map(
      (item) =>
        item.customText?.trim() ||
        settings.find((setting) => setting.id === item.masterId)?.name ||
        settings.find((setting) => setting.id === item.masterId)?.code ||
        (item.masterId ? 'Selected master' : ''),
    )
    .filter(Boolean)
    .join(', ') || '-';

import type { ClinicalSetting } from '../infrastructure/clinical.api';

export function settingTitle(item: ClinicalSetting) {
  switch (item.type) {
    case 'MEDICINE':
      return item.medicineName || '—';
    case 'ADVICE':
      return item.advice || '—';
    case 'FREQUENCY':
      return item.code || '—';
    default:
      return item.name || '—';
  }
}

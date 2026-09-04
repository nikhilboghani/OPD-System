import { Types } from 'mongoose';

import { ClinicalSettingModel, type ClinicalSettingType } from '@/modules/clinical-settings/clinical-setting.model';

type SeedContext = {
  clinicId: string;
  createdBy: string;
};

type SeedRecord = {
  type: ClinicalSettingType;
  keyField: 'name' | 'medicineName' | 'advice' | 'code';
  data: Record<string, unknown>;
};

const defaultRecords: SeedRecord[] = [
  { type: 'FREQUENCY', keyField: 'code', data: { code: 'OD', description: 'Once daily', displayOrder: 1 } },
  { type: 'FREQUENCY', keyField: 'code', data: { code: 'BD', description: 'Twice daily', displayOrder: 2 } },
  { type: 'FREQUENCY', keyField: 'code', data: { code: 'TDS', description: 'Three times daily', displayOrder: 3 } },
  { type: 'FREQUENCY', keyField: 'code', data: { code: 'HS', description: 'At bedtime', displayOrder: 4 } },

  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Pain during defecation', displayOrder: 1 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Bleeding per rectum', displayOrder: 2 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Itching around anus', displayOrder: 3 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Constipation', displayOrder: 4 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Swelling near anus', displayOrder: 5 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Pus discharge', displayOrder: 6 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Mucus discharge', displayOrder: 7 } },
  { type: 'COMPLAINT', keyField: 'name', data: { name: 'Incomplete evacuation', displayOrder: 8 } },

  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Anal fissure', displayOrder: 1 } },
  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Hemorrhoids', displayOrder: 2 } },
  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Fistula in ano', displayOrder: 3 } },
  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Perianal abscess', displayOrder: 4 } },
  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Pilonidal sinus', displayOrder: 5 } },
  { type: 'DIAGNOSIS', keyField: 'name', data: { name: 'Pruritus ani', displayOrder: 6 } },

  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Normal', displayOrder: 1 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Fissure', displayOrder: 2 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'External Pile', displayOrder: 3 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Swelling', displayOrder: 4 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Discharge', displayOrder: 5 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Skin Tag', displayOrder: 6 } },
  { type: 'EXAMINATION_INSPECTION', keyField: 'name', data: { name: 'Other', displayOrder: 7 } },

  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Not Done', displayOrder: 1 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Normal', displayOrder: 2 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Tenderness', displayOrder: 3 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Mass', displayOrder: 4 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Blood', displayOrder: 5 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Increased Tone', displayOrder: 6 } },
  { type: 'EXAMINATION_DRE', keyField: 'name', data: { name: 'Other', displayOrder: 7 } },

  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Not Done', displayOrder: 1 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Normal', displayOrder: 2 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Grade I', displayOrder: 3 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Grade II', displayOrder: 4 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Grade III', displayOrder: 5 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Grade IV', displayOrder: 6 } },
  { type: 'EXAMINATION_PROCTOSCOPY', keyField: 'name', data: { name: 'Other', displayOrder: 7 } },

  { type: 'EXAMINATION_LOCATION', keyField: 'name', data: { name: 'Anterior', displayOrder: 1 } },
  { type: 'EXAMINATION_LOCATION', keyField: 'name', data: { name: 'Posterior', displayOrder: 2 } },
  { type: 'EXAMINATION_LOCATION', keyField: 'name', data: { name: 'Left lateral', displayOrder: 3 } },
  { type: 'EXAMINATION_LOCATION', keyField: 'name', data: { name: 'Right lateral', displayOrder: 4 } },
  { type: 'EXAMINATION_LOCATION', keyField: 'name', data: { name: 'Multiple', displayOrder: 5 } },

  { type: 'ALLERGY', keyField: 'name', data: { name: 'Penicillin', allergyType: 'DRUG', displayOrder: 1 } },
  { type: 'ALLERGY', keyField: 'name', data: { name: 'Sulfa drugs', allergyType: 'DRUG', displayOrder: 2 } },
  { type: 'ALLERGY', keyField: 'name', data: { name: 'Aspirin', allergyType: 'DRUG', displayOrder: 3 } },
  { type: 'ALLERGY', keyField: 'name', data: { name: 'Latex', allergyType: 'OTHER', displayOrder: 4 } },
  { type: 'ALLERGY', keyField: 'name', data: { name: 'Food allergy', allergyType: 'FOOD', displayOrder: 5 } },

  {
    type: 'MEDICINE',
    keyField: 'medicineName',
    data: {
      medicineName: 'Lactulose',
      genericName: 'Lactulose',
      form: 'SYRUP',
      defaultDosage: '15 ml',
      defaultDuration: '7 days',
      defaultInstruction: 'Take at bedtime',
      displayOrder: 1,
    },
  },
  {
    type: 'MEDICINE',
    keyField: 'medicineName',
    data: {
      medicineName: 'Psyllium Husk',
      genericName: 'Ispaghula',
      form: 'POWDER',
      defaultDosage: '2 tsp',
      defaultDuration: '15 days',
      defaultInstruction: 'Take with warm water',
      displayOrder: 2,
    },
  },
  {
    type: 'MEDICINE',
    keyField: 'medicineName',
    data: {
      medicineName: 'Diltiazem Gel',
      genericName: 'Diltiazem',
      form: 'OINTMENT',
      defaultDosage: 'Apply locally',
      defaultDuration: '14 days',
      defaultInstruction: 'Apply after sitz bath',
      displayOrder: 3,
    },
  },
  {
    type: 'MEDICINE',
    keyField: 'medicineName',
    data: {
      medicineName: 'Paracetamol',
      genericName: 'Acetaminophen',
      strength: '500 mg',
      form: 'TABLET',
      defaultDosage: '1 tablet',
      defaultDuration: '3 days',
      defaultInstruction: 'After food',
      displayOrder: 4,
    },
  },

  { type: 'ADVICE', keyField: 'advice', data: { advice: 'Sitz bath twice daily', category: 'Lifestyle', displayOrder: 1 } },
  { type: 'ADVICE', keyField: 'advice', data: { advice: 'High fiber diet', category: 'Diet', displayOrder: 2 } },
  { type: 'ADVICE', keyField: 'advice', data: { advice: 'Drink adequate water', category: 'Diet', displayOrder: 3 } },
  { type: 'ADVICE', keyField: 'advice', data: { advice: 'Avoid straining during stool', category: 'Lifestyle', displayOrder: 4 } },

  { type: 'TREATMENT', keyField: 'name', data: { name: 'Conservative management', defaultCharge: 0, displayOrder: 1 } },
  { type: 'TREATMENT', keyField: 'name', data: { name: 'Rubber band ligation', defaultCharge: 0, displayOrder: 2 } },
  { type: 'TREATMENT', keyField: 'name', data: { name: 'Sclerotherapy', defaultCharge: 0, displayOrder: 3 } },
  { type: 'TREATMENT', keyField: 'name', data: { name: 'Fissure management', defaultCharge: 0, displayOrder: 4 } },

  { type: 'PRESET', keyField: 'name', data: { name: 'Fissure Follow-up', description: 'Common fissure follow-up defaults', followUpDays: 7, displayOrder: 1 } },
  { type: 'PRESET', keyField: 'name', data: { name: 'Hemorrhoids Review', description: 'Common hemorrhoids review defaults', followUpDays: 10, displayOrder: 2 } },
];

export const seedDefaultClinicalSettings = async ({ clinicId, createdBy }: SeedContext) => {
  const clinicObjectId = new Types.ObjectId(clinicId);
  const userObjectId = new Types.ObjectId(createdBy);
  let created = 0;
  let restored = 0;

  for (const record of defaultRecords) {
    const keyValue = record.data[record.keyField];
    const existing = await ClinicalSettingModel.findOne({
      clinicId: clinicObjectId,
      type: record.type,
      [record.keyField]: keyValue,
    });

    if (existing) {
      if (!existing.isActive) {
        existing.isActive = true;
        await existing.save();
        restored += 1;
      }

      continue;
    }

    await ClinicalSettingModel.create({
      ...record.data,
      clinicId: clinicObjectId,
      type: record.type,
      isActive: true,
      createdBy: userObjectId,
    });
    created += 1;
  }

  return { created, restored, total: defaultRecords.length };
};

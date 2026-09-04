import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { AddIcon, DeleteIcon, EditIcon, IconButton } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import { clinicalSettingsApi, type ClinicalSetting, type SettingType } from '../infrastructure/clinical.api';

const settingTabs: Array<{ type: SettingType; label: string; primaryLabel: string }> = [
  { type: 'COMPLAINT', label: 'Complaints', primaryLabel: 'Name' },
  { type: 'DIAGNOSIS', label: 'Diagnosis', primaryLabel: 'Name' },
  { type: 'ALLERGY', label: 'Allergies', primaryLabel: 'Name' },
  { type: 'MEDICINE', label: 'Medicines', primaryLabel: 'Medicine Name' },
  { type: 'ADVICE', label: 'Advice', primaryLabel: 'Advice' },
  { type: 'TREATMENT', label: 'Treatments', primaryLabel: 'Name' },
  { type: 'EXAMINATION_INSPECTION', label: 'Inspection', primaryLabel: 'Name' },
  { type: 'EXAMINATION_DRE', label: 'DRE', primaryLabel: 'Name' },
  { type: 'EXAMINATION_PROCTOSCOPY', label: 'Proctoscopy', primaryLabel: 'Name' },
  { type: 'EXAMINATION_LOCATION', label: 'Locations', primaryLabel: 'Name' },
  { type: 'FREQUENCY', label: 'Frequencies', primaryLabel: 'Code' },
  { type: 'PRESET', label: 'Presets', primaryLabel: 'Name' },
];
const defaultSettingTab = settingTabs[0]!;

const baseForm = {
  name: '',
  description: '',
  displayOrder: '',
  allergyType: 'DRUG',
  medicineName: '',
  genericName: '',
  strength: '',
  form: 'TABLET',
  defaultDosage: '',
  defaultDuration: '',
  defaultInstruction: '',
  advice: '',
  category: '',
  defaultCharge: '',
  code: '',
  followUpDays: '',
  isActive: true,
};

type SettingForm = typeof baseForm;

const schemaByType: Record<SettingType, z.ZodTypeAny> = {
  COMPLAINT: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  DIAGNOSIS: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  ALLERGY: z.object({
    name: z.string().trim().min(1, 'Name is required'),
    allergyType: z.enum(['DRUG', 'FOOD', 'OTHER']),
  }),
  MEDICINE: z.object({ medicineName: z.string().trim().min(1, 'Medicine name is required') }),
  ADVICE: z.object({ advice: z.string().trim().min(1, 'Advice is required') }),
  TREATMENT: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  EXAMINATION_INSPECTION: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  EXAMINATION_DRE: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  EXAMINATION_PROCTOSCOPY: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  EXAMINATION_LOCATION: z.object({ name: z.string().trim().min(1, 'Name is required') }),
  FREQUENCY: z.object({ code: z.string().trim().min(1, 'Code is required') }),
  PRESET: z.object({ name: z.string().trim().min(1, 'Name is required') }),
};

const settingTitle = (setting: ClinicalSetting) =>
  setting.medicineName ?? setting.advice ?? setting.code ?? setting.name ?? '-';
const pageSize = 10;

export const ClinicalSettingsPage = () => {
  const [activeType, setActiveType] = useState<SettingType>('COMPLAINT');
  const [settings, setSettings] = useState<ClinicalSetting[]>([]);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [modal, setModal] = useState<'ADD' | 'EDIT'>();
  const [selectedSetting, setSelectedSetting] = useState<ClinicalSetting>();
  const [form, setForm] = useState<SettingForm>(baseForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);
  const canManageSettings = true;

  const activeTab = useMemo(
    () => settingTabs.find((tab) => tab.type === activeType) ?? defaultSettingTab,
    [activeType],
  );
  const paginatedSettings = useMemo(
    () => settings.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [currentPage, settings],
  );

  const load = useCallback(async () => {
    try {
      const response = await clinicalSettingsApi.list(activeType, search, false);
      setSettings(response.data.settings);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinical settings.'));
    }
  }, [activeType, search, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeType, search]);

  const updateField = (field: keyof SettingForm, value: string | boolean) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openAdd = () => {
    setSelectedSetting(undefined);
    setForm(baseForm);
    setFieldErrors({});
    setModal('ADD');
  };

  const openEdit = (setting: ClinicalSetting) => {
    setSelectedSetting(setting);
    setForm({
      ...baseForm,
      name: setting.name ?? '',
      description: setting.description ?? '',
      displayOrder: setting.displayOrder?.toString() ?? '',
      allergyType: setting.allergyType ?? 'DRUG',
      medicineName: setting.medicineName ?? '',
      genericName: setting.genericName ?? '',
      strength: setting.strength ?? '',
      form: setting.form ?? 'TABLET',
      defaultDosage: setting.defaultDosage ?? '',
      defaultDuration: setting.defaultDuration ?? '',
      defaultInstruction: setting.defaultInstruction ?? '',
      advice: setting.advice ?? '',
      category: setting.category ?? '',
      defaultCharge: setting.defaultCharge?.toString() ?? '',
      code: setting.code ?? '',
      followUpDays: setting.followUpDays?.toString() ?? '',
      isActive: setting.isActive,
    });
    setFieldErrors({});
    setModal('EDIT');
  };

  const closeModal = () => {
    setModal(undefined);
    setSelectedSetting(undefined);
    setFieldErrors({});
  };

  const payload = () => ({
    name: form.name.trim() || undefined,
    description: form.description.trim() || undefined,
    displayOrder: form.displayOrder ? Number(form.displayOrder) : undefined,
    allergyType: form.allergyType as ClinicalSetting['allergyType'],
    medicineName: form.medicineName.trim() || undefined,
    genericName: form.genericName.trim() || undefined,
    strength: form.strength.trim() || undefined,
    form: form.form as ClinicalSetting['form'],
    defaultDosage: form.defaultDosage.trim() || undefined,
    defaultDuration: form.defaultDuration.trim() || undefined,
    defaultInstruction: form.defaultInstruction.trim() || undefined,
    advice: form.advice.trim() || undefined,
    category: form.category.trim() || undefined,
    defaultCharge: form.defaultCharge ? Number(form.defaultCharge) : undefined,
    code: form.code.trim() || undefined,
    followUpDays: form.followUpDays ? Number(form.followUpDays) : undefined,
    isActive: form.isActive,
  });

  const saveSetting = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = schemaByType[activeType].safeParse(payload());

    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }

    try {
      if (modal === 'EDIT' && selectedSetting) {
        await clinicalSettingsApi.update(activeType, selectedSetting.id, payload());
        showSuccess('Clinical setting updated successfully');
      } else {
        await clinicalSettingsApi.create(activeType, payload());
        showSuccess('Clinical setting created successfully');
      }

      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save clinical setting.'));
    }
  };

  const seedDefaults = async () => {
    try {
      const response = await clinicalSettingsApi.seedDefaults();
      showSuccess(`Defaults applied: ${response.data.created} created, ${response.data.restored} restored`);
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to seed default clinical settings.'));
    }
  };

  const deleteSetting = async (setting: ClinicalSetting) => {
    const confirmed = window.confirm(`Delete ${settingTitle(setting)}?`);

    if (!confirmed) {
      return;
    }

    try {
      await clinicalSettingsApi.delete(activeType, setting.id);
      showSuccess('Clinical setting deleted successfully');
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to delete clinical setting.'));
    }
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">Manage clinic-specific masters used during consultations.</p>
        {canManageSettings ? (
          <div className="flex flex-wrap gap-2">
            <button className="inline-flex h-9 items-center gap-2 rounded-md border border-teal-200 px-3 text-sm font-semibold text-teal-700 hover:bg-teal-50" onClick={seedDefaults} type="button">
              <AddIcon /> Seed Defaults
            </button>
            <button className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white hover:bg-teal-800" onClick={openAdd} type="button">
              <AddIcon /> Add {activeTab.primaryLabel}
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 overflow-x-auto">
        <div className="flex min-w-max gap-2">
          {settingTabs.map((tab) => (
            <button
              className={`h-9 rounded-md border px-3 text-sm font-semibold ${tab.type === activeType ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
              key={tab.type}
              onClick={() => setActiveType(tab.type)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 bg-white p-3">
        <input className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm" placeholder={`Search ${activeTab.label.toLowerCase()}...`} value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="mt-3 overflow-x-auto border-y border-slate-200">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-16 px-3 py-3">Sr No</th>
                <th className="px-3 py-3">{activeTab.primaryLabel}</th>
                <th className="px-3 py-3">Details</th>
                <th className="w-32 px-3 py-3">Status</th>
                {canManageSettings ? <th className="w-32 px-3 py-3">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {paginatedSettings.map((setting, index) => (
                <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={setting.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-500">{(currentPage - 1) * pageSize + index + 1}</td>
                  <td className="px-3 py-2.5 font-semibold">{settingTitle(setting)}</td>
                  <td className="px-3 py-2.5 text-slate-600">{setting.description ?? setting.category ?? setting.genericName ?? '-'}</td>
                  <td className="px-3 py-2.5">
                    <StatusBadge tone={setting.isActive ? 'success' : 'warning'}>{setting.isActive ? 'Active' : 'Inactive'}</StatusBadge>
                  </td>
                  {canManageSettings ? (
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <IconButton label="Edit setting" onClick={() => openEdit(setting)} tone="primary"><EditIcon /></IconButton>
                        <IconButton label="Delete setting" onClick={() => deleteSetting(setting)} tone="danger"><DeleteIcon /></IconButton>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
              {!settings.length ? (
                <tr>
                  <td className="border-t border-slate-200 p-5 text-center text-sm text-slate-500" colSpan={canManageSettings ? 5 : 4}>
                    No {activeTab.label.toLowerCase()} found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <Pagination currentPage={currentPage} pageSize={pageSize} totalItems={settings.length} onPageChange={setCurrentPage} />
        </div>
      </div>

      {modal ? (
        <Modal title={`${modal === 'ADD' ? 'Add' : 'Edit'} ${activeTab.label}`} onClose={closeModal}>
          <form noValidate onSubmit={saveSetting}>
            <div className="grid gap-4 md:grid-cols-2">
              {activeType !== 'MEDICINE' && activeType !== 'ADVICE' && activeType !== 'FREQUENCY' ? (
                <label className="text-sm font-medium text-slate-700">
                  Name <RequiredMark />
                  <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.name} onChange={(event) => updateField('name', event.target.value)} />
                  <FieldError message={fieldErrors.name} />
                </label>
              ) : null}
              {activeType === 'MEDICINE' ? (
                <>
                  <label className="text-sm font-medium text-slate-700">
                    Medicine Name <RequiredMark />
                    <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.medicineName} onChange={(event) => updateField('medicineName', event.target.value)} />
                    <FieldError message={fieldErrors.medicineName} />
                  </label>
                  <label className="text-sm font-medium text-slate-700">Generic Name<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.genericName} onChange={(event) => updateField('genericName', event.target.value)} /></label>
                  <label className="text-sm font-medium text-slate-700">Strength<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.strength} onChange={(event) => updateField('strength', event.target.value)} /></label>
                  <label className="text-sm font-medium text-slate-700">Form<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.form} onChange={(event) => updateField('form', event.target.value)}><option>TABLET</option><option>CAPSULE</option><option>SYRUP</option><option>CREAM</option><option>OINTMENT</option><option>POWDER</option><option>INJECTION</option><option>OTHER</option></select></label>
                  <label className="text-sm font-medium text-slate-700">Default Dosage<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.defaultDosage} onChange={(event) => updateField('defaultDosage', event.target.value)} /></label>
                  <label className="text-sm font-medium text-slate-700">Default Duration<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.defaultDuration} onChange={(event) => updateField('defaultDuration', event.target.value)} /></label>
                </>
              ) : null}
              {activeType === 'ADVICE' ? (
                <label className="text-sm font-medium text-slate-700 md:col-span-2">
                  Advice <RequiredMark />
                  <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.advice} onChange={(event) => updateField('advice', event.target.value)} />
                  <FieldError message={fieldErrors.advice} />
                </label>
              ) : null}
              {activeType === 'FREQUENCY' ? (
                <label className="text-sm font-medium text-slate-700">
                  Code <RequiredMark />
                  <input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.code} onChange={(event) => updateField('code', event.target.value)} />
                  <FieldError message={fieldErrors.code} />
                </label>
              ) : null}
              {activeType === 'ALLERGY' ? (
                <label className="text-sm font-medium text-slate-700">Type<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.allergyType} onChange={(event) => updateField('allergyType', event.target.value)}><option>DRUG</option><option>FOOD</option><option>OTHER</option></select></label>
              ) : null}
              {activeType === 'TREATMENT' ? (
                <label className="text-sm font-medium text-slate-700">Default Charge<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" min="0" type="number" value={form.defaultCharge} onChange={(event) => updateField('defaultCharge', event.target.value)} /></label>
              ) : null}
              {activeType === 'PRESET' ? (
                <label className="text-sm font-medium text-slate-700">Follow-up Days<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" min="0" type="number" value={form.followUpDays} onChange={(event) => updateField('followUpDays', event.target.value)} /></label>
              ) : null}
              <label className="text-sm font-medium text-slate-700 md:col-span-2">Description<input className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.description} onChange={(event) => updateField('description', event.target.value)} /></label>
              <label className="text-sm font-medium text-slate-700">Status<select className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2" value={form.isActive ? 'ACTIVE' : 'INACTIVE'} onChange={(event) => updateField('isActive', event.target.value === 'ACTIVE')}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={closeModal} type="button">Cancel</button>
              <button className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white" type="submit">Save</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </section>
  );
};

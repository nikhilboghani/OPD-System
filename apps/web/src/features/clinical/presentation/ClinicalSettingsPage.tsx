import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { AddIcon, DeleteIcon, EditIcon, IconButton } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Loader, PageLoader } from '@/shared/components/Loader';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import { getZodFieldErrors, type FieldErrors } from '@/shared/utils/form-validation';

import {
  clinicalSettingsApi,
  type ClinicalSetting,
  type SettingType,
} from '../infrastructure/clinical.api';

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
  const [isLoading, setIsLoading] = useState(true);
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
    setIsLoading(true);
    try {
      const response = await clinicalSettingsApi.list(activeType, search, false);
      setSettings(response.data.settings);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinical settings.'));
    } finally {
      setIsLoading(false);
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

  if (isLoading && settings.length === 0) {
    return <PageLoader label="Loading settings" />;
  }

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
        const response = await clinicalSettingsApi.update(
          activeType,
          selectedSetting.id,
          payload(),
        );
        setSettings((current) =>
          current.map((setting) =>
            setting.id === selectedSetting.id ? response.data.setting : setting,
          ),
        );
        showSuccess('Clinical setting updated successfully');
      } else {
        const response = await clinicalSettingsApi.create(activeType, payload());
        setSettings((current) => [response.data.setting, ...current]);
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
      showSuccess(
        `Defaults applied: ${response.data.created} created, ${response.data.restored} restored`,
      );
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
      setSettings((current) => current.filter((item) => item.id !== setting.id));
      showSuccess('Clinical setting deleted successfully');
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to delete clinical setting.'));
    }
  };

  return (
    <PullToRefresh onRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-950 md:hidden">Clinical Settings</h2>
        </div>
        {canManageSettings ? (
          <div className="flex gap-2">
            <button
              aria-label="Seed defaults"
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-teal-200 px-2.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 sm:gap-2 sm:px-3 sm:text-sm"
              onClick={seedDefaults}
              title="Seed defaults"
              type="button"
            >
              <AddIcon /> <span>Defaults</span>
            </button>
            <button
              aria-label={`Add ${activeTab.primaryLabel}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-teal-700 px-2.5 text-xs font-semibold text-white hover:bg-teal-800 sm:gap-2 sm:px-3 sm:text-sm"
              onClick={openAdd}
              title={`Add ${activeTab.primaryLabel}`}
              type="button"
            >
              <AddIcon /> <span>Add</span>
            </button>
          </div>
        ) : null}
      </div>
      {isLoading ? (
        <div className="mt-3 inline-flex items-center gap-2 rounded-md border border-teal-100 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
          <Loader className="size-4" label="Refreshing settings" />
          Refreshing settings
        </div>
      ) : null}

      <div className="-mx-3 mt-4 overflow-x-auto px-3">
        <div className="flex min-w-max gap-2 pb-1">
          {settingTabs.map((tab) => (
            <button
              className={`h-9 rounded-full border px-4 text-sm font-semibold ${tab.type === activeType ? 'border-teal-700 bg-teal-700 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600'}`}
              key={tab.type}
              onClick={() => setActiveType(tab.type)}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <input
          className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
          placeholder={`Search ${activeTab.label.toLowerCase()}...`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="mt-3 grid gap-2 md:hidden">
          {paginatedSettings.map((setting, index) => (
            <article
              className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-2.5 shadow-sm"
              key={setting.id}
            >
              <div className="min-w-0">
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2">
                  <span className="mt-0.5 shrink-0 text-xs font-semibold text-slate-400">
                    {(currentPage - 1) * pageSize + index + 1}.
                  </span>
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold leading-5 text-slate-950">
                      {settingTitle(setting)}
                    </h2>
                    <p className="mt-0.5 break-words text-xs leading-4 text-slate-500">
                      {setting.description ??
                        setting.category ??
                        setting.genericName ??
                        activeTab.primaryLabel}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex min-w-0 items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <StatusBadge tone={setting.isActive ? 'success' : 'warning'}>
                    {setting.isActive ? 'Active' : 'Inactive'}
                  </StatusBadge>
                  {canManageSettings ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <IconButton
                        label="Edit setting"
                        onClick={() => openEdit(setting)}
                        tone="primary"
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        label="Delete setting"
                        onClick={() => deleteSetting(setting)}
                        tone="danger"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
          {!settings.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No {activeTab.label.toLowerCase()} found.
            </div>
          ) : null}
        </div>
        <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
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
                  <td className="px-3 py-2.5 font-medium text-slate-500">
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{settingTitle(setting)}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {setting.description ?? setting.category ?? setting.genericName ?? '-'}
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge tone={setting.isActive ? 'success' : 'warning'}>
                      {setting.isActive ? 'Active' : 'Inactive'}
                    </StatusBadge>
                  </td>
                  {canManageSettings ? (
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <IconButton
                          label="Edit setting"
                          onClick={() => openEdit(setting)}
                          tone="primary"
                        >
                          <EditIcon />
                        </IconButton>
                        <IconButton
                          label="Delete setting"
                          onClick={() => deleteSetting(setting)}
                          tone="danger"
                        >
                          <DeleteIcon />
                        </IconButton>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
              {!settings.length ? (
                <tr>
                  <td
                    className="border-t border-slate-200 p-5 text-center text-sm text-slate-500"
                    colSpan={canManageSettings ? 5 : 4}
                  >
                    No {activeTab.label.toLowerCase()} found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={settings.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {modal ? (
        <Modal
          title={`${modal === 'ADD' ? 'Add' : 'Edit'} ${activeTab.label}`}
          onClose={closeModal}
        >
          <form noValidate onSubmit={saveSetting}>
            <div className="grid gap-4 lg:grid-cols-2">
              {activeType !== 'MEDICINE' &&
              activeType !== 'ADVICE' &&
              activeType !== 'FREQUENCY' ? (
                <label className="text-sm font-medium text-slate-700">
                  Name <RequiredMark />
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={form.name}
                    onChange={(event) => updateField('name', event.target.value)}
                  />
                  <FieldError message={fieldErrors.name} />
                </label>
              ) : null}
              {activeType === 'MEDICINE' ? (
                <>
                  <label className="text-sm font-medium text-slate-700">
                    Medicine Name <RequiredMark />
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.medicineName}
                      onChange={(event) => updateField('medicineName', event.target.value)}
                    />
                    <FieldError message={fieldErrors.medicineName} />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Generic Name
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.genericName}
                      onChange={(event) => updateField('genericName', event.target.value)}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Strength
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.strength}
                      onChange={(event) => updateField('strength', event.target.value)}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Form
                    <select
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.form}
                      onChange={(event) => updateField('form', event.target.value)}
                    >
                      <option>TABLET</option>
                      <option>CAPSULE</option>
                      <option>SYRUP</option>
                      <option>CREAM</option>
                      <option>OINTMENT</option>
                      <option>POWDER</option>
                      <option>INJECTION</option>
                      <option>OTHER</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Default Dosage
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.defaultDosage}
                      onChange={(event) => updateField('defaultDosage', event.target.value)}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Default Duration
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      value={form.defaultDuration}
                      onChange={(event) => updateField('defaultDuration', event.target.value)}
                    />
                  </label>
                </>
              ) : null}
              {activeType === 'ADVICE' ? (
                <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                  Advice <RequiredMark />
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={form.advice}
                    onChange={(event) => updateField('advice', event.target.value)}
                  />
                  <FieldError message={fieldErrors.advice} />
                </label>
              ) : null}
              {activeType === 'FREQUENCY' ? (
                <label className="text-sm font-medium text-slate-700">
                  Code <RequiredMark />
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={form.code}
                    onChange={(event) => updateField('code', event.target.value)}
                  />
                  <FieldError message={fieldErrors.code} />
                </label>
              ) : null}
              {activeType === 'ALLERGY' ? (
                <label className="text-sm font-medium text-slate-700">
                  Type
                  <select
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    value={form.allergyType}
                    onChange={(event) => updateField('allergyType', event.target.value)}
                  >
                    <option>DRUG</option>
                    <option>FOOD</option>
                    <option>OTHER</option>
                  </select>
                </label>
              ) : null}
              {activeType === 'TREATMENT' ? (
                <label className="text-sm font-medium text-slate-700">
                  Default Charge
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    min="0"
                    type="number"
                    value={form.defaultCharge}
                    onChange={(event) => updateField('defaultCharge', event.target.value)}
                  />
                </label>
              ) : null}
              {activeType === 'PRESET' ? (
                <label className="text-sm font-medium text-slate-700">
                  Follow-up Days
                  <input
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                    min="0"
                    type="number"
                    value={form.followUpDays}
                    onChange={(event) => updateField('followUpDays', event.target.value)}
                  />
                </label>
              ) : null}
              <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                Description
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.description}
                  onChange={(event) => updateField('description', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700">
                Status
                <select
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  value={form.isActive ? 'ACTIVE' : 'INACTIVE'}
                  onChange={(event) => updateField('isActive', event.target.value === 'ACTIVE')}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
                onClick={closeModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
                type="submit"
              >
                Save
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

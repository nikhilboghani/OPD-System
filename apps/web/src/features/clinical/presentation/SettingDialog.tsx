import { PresetFields, type Preset } from './PresetFields';
import { useEffect, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Modal } from '@/shared/components/Modal';
import { FieldError } from '@/shared/components/FieldError';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { SearchSelect } from '@/shared/components/SearchSelect';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  clinicalSettingsApi,
  type ClinicalSetting,
  type SettingType,
} from '../infrastructure/clinical.api';

type Props = {
  type: SettingType;
  single: string;
  mode: 'view' | 'edit' | 'add';
  item?: ClinicalSetting;
  onClose: () => void;
  onEdit: () => void;
  onSaved: (item: ClinicalSetting) => void;
};
type Field = {
  key: keyof ClinicalSetting;
  label: string;
  kind?: 'long' | 'integer' | 'money';
  required?: boolean;
  wide?: boolean;
  choices?: { value: string; label: string }[];
};
type Group = { title: string; fields: Field[] };
const options = (values: string[]) =>
  values.map((value) => ({ value, label: value[0] + value.slice(1).toLowerCase() }));
const primary = (key: Field['key'], label: string): Field => ({ key, label, required: true });
function identity(type: SettingType, single: string): Field[] {
  const name = primary('name', single.charAt(0).toUpperCase() + single.slice(1) + ' name');
  switch (type) {
    case 'MEDICINE':
      return [
        primary('medicineName', 'Medicine name'),
        { key: 'genericName', label: 'Generic name' },
        {
          key: 'form',
          label: 'Form',
          choices: options([
            'TABLET',
            'CAPSULE',
            'SYRUP',
            'CREAM',
            'OINTMENT',
            'POWDER',
            'INJECTION',
            'OTHER',
          ]),
        },
        { key: 'strength', label: 'Strength' },
      ];
    case 'ADVICE':
      return [
        { ...primary('advice', 'Advice'), kind: 'long' },
        { key: 'category', label: 'Category', wide: true },
      ];
    case 'FREQUENCY':
      return [{ ...primary('code', 'Frequency code'), wide: true }];
    case 'ALLERGY':
      return [
        name,
        { key: 'allergyType', label: 'Allergy type', choices: options(['DRUG', 'FOOD', 'OTHER']) },
      ];
    case 'PRESET':
      return [name, { key: 'followUpDays', label: 'Follow-up (days)', kind: 'integer' }];
    case 'TREATMENT':
      return [name, { key: 'defaultCharge', label: 'Default charge (₹)', kind: 'money' }];
    default:
      return [{ ...name, wide: true }];
  }
}
function validate(field: Field, value: string) {
  if (!value) return field.required ? field.label + ' is required' : undefined;
  if (field.kind === 'integer' && !z.coerce.number().int().min(0).safe().safeParse(value).success)
    return 'Enter a whole number of 0 or more';
  if (
    field.kind === 'money' &&
    (!z.coerce.number().finite().min(0).safeParse(value).success ||
      !/^\d+(\.\d{1,2})?$/.test(value))
  )
    return 'Enter a non-negative amount with up to two decimal places';
}
const inputStyle =
  'mt-1.5 min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-brand-600';
export function SettingDialog({ type, single, mode, item, onClose, onEdit, onSaved }: Props) {
  const readOnly = mode === 'view';
  const [presetChanges, setPresetChanges] = useState<Preset>({});
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(item ?? {}).map(([key, value]) => [key, String(value ?? '')]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [frequencies, setFrequencies] = useState<ClinicalSetting[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (type !== 'MEDICINE') return;
    let current = true;
    clinicalSettingsApi
      .list('FREQUENCY', '', false)
      .then(({ data }) => {
        if (current) setFrequencies(data.settings);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [type]);
  const frequencyChoices = (frequencies ?? [])
    .filter((f) => f.isActive || f.id === item?.defaultFrequencyId)
    .map((f) => ({
      value: f.id,
      label:
        [f.code, f.description].filter(Boolean).join(' · ') + (f.isActive ? '' : ' (inactive)'),
    }));
  if (
    item?.defaultFrequencyId &&
    !frequencyChoices.some((f) => f.value === item.defaultFrequencyId)
  )
    frequencyChoices.push({
      value: item.defaultFrequencyId,
      label: failed || frequencies ? 'Saved frequency unavailable' : 'Loading…',
    });
  const groups: Group[] = [
    {
      title: 'Details',
      fields: [
        ...identity(type, single),
        { key: 'description', label: 'Description', kind: 'long' },
      ],
    },
  ];
  if (type === 'MEDICINE')
    groups.push({
      title: 'Prescription defaults',
      fields: [
        { key: 'defaultDosage', label: 'Dosage' },
        { key: 'defaultFrequencyId', label: 'Frequency', choices: frequencyChoices },
        { key: 'defaultDuration', label: 'Duration', wide: true },
        { key: 'defaultInstruction', label: 'Instructions', kind: 'long' },
      ],
    });
  groups.push({
    title: 'Availability and order',
    fields: [
      { key: 'displayOrder', label: 'Display order', kind: 'integer' },
      ...(item
        ? [
            {
              key: 'isActive' as const,
              label: 'Status',
              choices: [
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ],
            },
          ]
        : []),
    ],
  });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || readOnly) return;
    const issues: Record<string, string> = {};
    const values: Partial<ClinicalSetting> = { ...presetChanges };
    for (const field of groups.flatMap((g) => g.fields)) {
      const key = field.key;
      const value = draft[key]?.trim() ?? '';
      const error = validate(field, value);
      if (error) issues[key] = error;
      if (!value && item?.[key] == null) continue;
      Object.assign(values, {
        [key]: !value
          ? undefined
          : key === 'isActive'
            ? value === 'true'
            : field.kind === 'integer' || field.kind === 'money'
              ? Number(value)
              : value,
      });
    }
    setErrors(issues);
    setFailure('');
    const invalid = Object.keys(issues)[0];
    if (invalid) {
      event.currentTarget.querySelector<HTMLElement>('[name="' + invalid + '"]')?.focus();
      return;
    }
    setSaving(true);
    try {
      const { data } = item
        ? await clinicalSettingsApi.update(type, item.id, values)
        : await clinicalSettingsApi.create(type, values);
      onSaved(data.setting);
    } catch (error) {
      setFailure(getApiErrorMessage(error, 'Unable to save changes.'));
      setSaving(false);
    }
  }
  function renderField(field: Field) {
    const { key, label, kind, choices } = field;
    const value = draft[key] ?? '';
    const change = (next: string) => {
      setDraft((prev) => ({ ...prev, [key]: next }));
      setErrors((prev) => ({ ...prev, [key]: '' }));
    };
    const props = {
      name: key,
      id: 'setting-' + key,
      value,
      className: inputStyle,
      required: field.required,
      'aria-invalid': !!errors[key],
    };
    return (
      <div
        key={key}
        className={'min-w-0 ' + (field.wide || kind === 'long' ? 'sm:col-span-2' : '')}
      >
        {readOnly ? (
          <>
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-sm font-semibold whitespace-pre-wrap wrap-anywhere">
              {choices?.find((c) => c.value === value)?.label || value || '—'}
            </p>
          </>
        ) : (
          <>
            <label htmlFor={props.id} className="block text-sm font-medium text-slate-700">
              {label}
              {field.required && <RequiredMark />}
            </label>
            {key === 'defaultFrequencyId' ? (
              <>
                <SearchSelect
                  label={label}
                  value={value}
                  options={[{ value: '', label: 'No default' }, ...frequencyChoices]}
                  disabled={!frequencies}
                  placeholder={failed ? 'Unavailable' : frequencies ? 'No default' : 'Loading…'}
                  onChange={change}
                />
                {failed && (
                  <FieldError message="Could not load frequencies. Your saved selection will be kept." />
                )}
              </>
            ) : choices ? (
              <select {...props} onChange={(e) => change(e.target.value)}>
                {key !== 'isActive' && <option value="">Unspecified</option>}
                {choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            ) : kind === 'long' ? (
              <textarea
                {...props}
                rows={key === 'advice' ? 4 : 2}
                onChange={(e) => change(e.target.value)}
              />
            ) : (
              <input
                {...props}
                type="text"
                inputMode={kind === 'money' ? 'decimal' : kind === 'integer' ? 'numeric' : 'text'}
                onChange={(e) => change(e.target.value)}
              />
            )}
            <FieldError message={errors[key]} />
            {key === 'displayOrder' && (
              <p className="mt-1 text-xs text-slate-500">Lower numbers appear first.</p>
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <Modal
      title={(readOnly ? 'View ' : item ? 'Edit ' : 'Add ') + single}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form noValidate onSubmit={submit} className="space-y-5">
        {groups.map((group, index) => (
          <fieldset key={group.title} disabled={saving} className="min-w-0">
            <legend
              className={
                index === 0
                  ? 'sr-only'
                  : 'mb-3 w-full border-t border-slate-200 pt-4 text-sm font-bold text-brand-800'
              }
            >
              {group.title}
            </legend>
            <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
              {group.fields.map(renderField)}
              {index === 0 && type === 'PRESET' && (
                <div className="sm:col-span-2">
                  <PresetFields
                    value={{ ...item, ...presetChanges }}
                    readOnly={readOnly}
                    onChange={(change) => setPresetChanges((prev) => ({ ...prev, ...change }))}
                  />
                </div>
              )}
              {index === groups.length - 1 && !item && (
                <p className="self-center text-sm text-slate-600">
                  New entries are active and available during visits.
                </p>
              )}
            </div>
          </fieldset>
        ))}
        <FieldError message={failure} />
        <div className="form-actions flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold"
          >
            {readOnly ? 'Close' : 'Cancel'}
          </button>
          {readOnly ? (
            <button
              type="button"
              onClick={onEdit}
              className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
            >
              Edit
            </button>
          ) : (
            <button
              key="save"
              disabled={saving}
              type="submit"
              className="min-h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white"
            >
              {saving ? 'Saving…' : item ? 'Save changes' : 'Save'}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

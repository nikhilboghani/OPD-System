import { useEffect, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { SearchSelect } from '@/shared/components/SearchSelect';
import {
  clinicalSettingsApi,
  type ClinicalSetting,
  type SettingType,
} from '../infrastructure/clinical.api';
import { settingTitle } from './settingTitle';

const links = [
  ['complaintIds', 'COMPLAINT', 'Complaints'],
  ['diagnosisIds', 'DIAGNOSIS', 'Diagnoses'],
  ['treatmentIds', 'TREATMENT', 'Treatments'],
  ['adviceIds', 'ADVICE', 'Advice'],
  ['medicines', 'MEDICINE', 'Medicines'],
] as const;
type Key = (typeof links)[number][0];
export type Preset = Pick<ClinicalSetting, Key>;
type Medicine = NonNullable<Preset['medicines']>[number];
type Props = { value: Preset; onChange: (value: Preset) => void; readOnly: boolean };
export function PresetFields({ value, onChange, readOnly }: Props) {
  const [entries, setEntries] = useState<Partial<Record<SettingType, ClinicalSetting[]>>>({});
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    const categories: SettingType[] = [...links.map((link) => link[1]), 'FREQUENCY'];
    for (const type of categories) {
      clinicalSettingsApi
        .list(type, '', false)
        .then(({ data }) => {
          if (current) setEntries((prev) => ({ ...prev, [type]: data.settings }));
        })
        .catch(() => {
          if (current) setFailed(true);
        });
    }
    return () => {
      current = false;
    };
  }, []);
  function name(type: SettingType, id: string) {
    const row = entries[type]?.find((item) => item.id === id);
    return row
      ? settingTitle(row) + (row.isActive ? '' : ' (inactive)')
      : entries[type] || failed
        ? 'Unavailable entry'
        : 'Loading…';
  }
  const medicines = value.medicines ?? [];
  function update(medicineId: string, patch: Partial<Medicine>) {
    onChange({
      medicines: medicines.map((m) => (m.medicineId === medicineId ? { ...m, ...patch } : m)),
    });
  }
  function detail(m: Medicine) {
    const fields = [
      ['dosage', 'Dosage'],
      ['duration', 'Duration'],
      ['instruction', 'Instructions'],
    ] as const;
    if (readOnly)
      return (
        <p className="text-sm text-slate-600">
          {[m.dosage, m.frequencyId && name('FREQUENCY', m.frequencyId), m.duration, m.instruction]
            .filter(Boolean)
            .join(' · ')}
        </p>
      );
    return (
      <div className="grid gap-3 pb-3 sm:grid-cols-2">
        {fields.map(([key, label]) => (
          <label key={key} className="min-w-0 text-sm">
            {label}
            <input
              value={m[key] ?? ''}
              onChange={(e) => update(m.medicineId, { [key]: e.target.value })}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
            />
          </label>
        ))}
        <div className="min-w-0 text-sm sm:col-start-2 sm:row-start-1">
          Frequency
          <SearchSelect
            label="Frequency"
            disabled={!entries.FREQUENCY}
            options={[
              { value: '', label: 'No frequency' },
              ...(entries.FREQUENCY ?? [])
                .filter((f) => f.isActive || f.id === m.frequencyId)
                .map((f) => ({ value: f.id, label: name('FREQUENCY', f.id) })),
            ]}
            value={m.frequencyId}
            placeholder={m.frequencyId ? name('FREQUENCY', m.frequencyId) : 'No frequency'}
            onChange={(id) => update(m.medicineId, { frequencyId: id || undefined })}
          />
        </div>
      </div>
    );
  }
  return (
    <section className="space-y-4 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-bold text-brand-800">Preset contents</h3>
      {failed && (
        <p role="alert" className="text-sm text-rose-700">
          Some lists could not load. Saved selections are retained.
        </p>
      )}
      {links.map(([key, type, label]) => {
        const ids = key === 'medicines' ? medicines.map((m) => m.medicineId) : (value[key] ?? []);
        const choices = entries[type]
          ?.filter((row) => row.isActive && !ids.includes(row.id))
          .map((row) => ({
            value: row.id,
            label: [settingTitle(row), row.strength, row.form?.toLowerCase()]
              .filter(Boolean)
              .join(' · '),
          }));
        function add(id: string) {
          if (key === 'medicines') onChange({ medicines: [...medicines, { medicineId: id }] });
          else onChange({ [key]: [...ids, id] });
        }
        return (
          <div key={key} className="min-w-0">
            <p className="text-sm font-medium text-slate-700">{label}</p>
            {!readOnly && (
              <SearchSelect
                label={label}
                value=""
                options={choices ?? []}
                placeholder={
                  choices?.length
                    ? 'Select to add'
                    : choices
                      ? 'No available entries'
                      : failed
                        ? 'Unavailable'
                        : 'Loading…'
                }
                disabled={!choices?.length}
                onChange={add}
              />
            )}
            {readOnly && !ids.length && <p className="text-sm text-slate-500">None</p>}
            {ids.map((id, index) => (
              <div key={id} className="mt-1.5 rounded-lg bg-brand-50 px-3 wrap-anywhere">
                <div className="flex min-h-11 items-center justify-between gap-2 text-sm font-semibold">
                  {name(type, id)}
                  {!readOnly && (
                    <button
                      type="button"
                      className="grid size-11 shrink-0 place-items-center text-slate-600"
                      aria-label={'Remove ' + name(type, id)}
                      onClick={() =>
                        onChange(
                          key === 'medicines'
                            ? { medicines: medicines.filter((m) => m.medicineId !== id) }
                            : { [key]: ids.filter((v) => v !== id) },
                        )
                      }
                    >
                      <FiX />
                    </button>
                  )}
                </div>
                {key === 'medicines' && medicines[index] && detail(medicines[index])}
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}

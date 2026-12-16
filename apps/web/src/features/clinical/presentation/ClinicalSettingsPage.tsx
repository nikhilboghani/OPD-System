import { useSearchParams } from 'react-router-dom';
import type { IconType } from 'react-icons';
import {
  FiActivity,
  FiChevronLeft,
  FiChevronRight,
  FiAlertTriangle,
  FiBox,
  FiClipboard,
  FiClock,
  FiEye,
  FiFileText,
  FiHeart,
  FiLayers,
  FiMapPin,
  FiSearch,
  FiTarget,
  FiDatabase,
  FiPower,
} from 'react-icons/fi';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AddIcon, EditIcon, IconButton, ViewAction } from '@/shared/components/IconButton';
import { Loader } from '@/shared/components/Loader';
import { Pagination } from '@/shared/components/Pagination';
import { StatusBadge } from '@/shared/components/StatusBadge';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  clinicalSettingsApi,
  type ClinicalSetting,
  type SettingType,
} from '../infrastructure/clinical.api';
import { settingTitle } from './settingTitle';
import { SettingDialog } from './SettingDialog';

type Category = { type: SettingType; label: string; Icon: IconType; single: string };
const settingTabs: Category[] = [
  { type: 'COMPLAINT', label: 'Complaints', Icon: FiActivity, single: 'complaint' },
  { type: 'DIAGNOSIS', label: 'Diagnoses', Icon: FiTarget, single: 'diagnosis' },
  { type: 'ALLERGY', label: 'Allergies', Icon: FiAlertTriangle, single: 'allergy' },
  {
    type: 'EXAMINATION_INSPECTION',
    label: 'Inspection',
    Icon: FiEye,
    single: 'inspection finding',
  },
  { type: 'EXAMINATION_DRE', label: 'DRE', Icon: FiClipboard, single: 'DRE finding' },
  {
    type: 'EXAMINATION_PROCTOSCOPY',
    label: 'Proctoscopy',
    Icon: FiSearch,
    single: 'proctoscopy finding',
  },
  {
    type: 'EXAMINATION_LOCATION',
    label: 'Locations',
    Icon: FiMapPin,
    single: 'location',
  },
  { type: 'TREATMENT', label: 'Treatments', Icon: FiHeart, single: 'treatment' },
  { type: 'MEDICINE', label: 'Medicines', Icon: FiBox, single: 'medicine' },
  { type: 'FREQUENCY', label: 'Frequencies', Icon: FiClock, single: 'frequency' },
  { type: 'ADVICE', label: 'Advice', Icon: FiFileText, single: 'advice' },
  { type: 'PRESET', label: 'Presets', Icon: FiLayers, single: 'preset' },
];
const defaultSettingTab = settingTabs[0]!;

const pageSize = 10;

function summary(item: ClinicalSetting) {
  switch (item.type) {
    case 'MEDICINE':
      return [item.genericName, item.strength, item.form?.toLowerCase()]
        .filter(Boolean)
        .join(' · ');
    case 'TREATMENT':
      return item.defaultCharge != null
        ? '₹' + item.defaultCharge.toLocaleString('en-IN')
        : undefined;
    case 'ADVICE':
      return item.category;
    case 'ALLERGY':
      return item.allergyType?.toLowerCase();
    case 'PRESET':
      return item.followUpDays != null
        ? 'Follow-up after ' + item.followUpDays + ' days'
        : undefined;
    default:
      return item.description;
  }
}

export function ClinicalSettingsPage() {
  const [params, setParams] = useSearchParams();
  const current =
    settingTabs.find((item) => item.type === params.get('category')) ?? defaultSettingTab;
  const [applying, setApplying] = useState(false);
  const [revision, refresh] = useState(0);
  const toast = useToastStore();
  function select(type: SettingType) {
    const next = new URLSearchParams(params);
    next.set('category', type);
    setParams(next, { replace: true });
  }
  async function applyDefaults() {
    if (
      applying ||
      !window.confirm(
        'Add missing defaults and reactivate inactive defaults across all categories?',
      )
    )
      return;
    setApplying(true);
    try {
      const { data } = await clinicalSettingsApi.seedDefaults();
      toast.success(
        data.total
          ? data.created + ' defaults added, ' + data.restored + ' reactivated.'
          : 'Defaults queued for sync.',
      );
      refresh((value) => value + 1);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Unable to apply defaults.'));
    } finally {
      setApplying(false);
    }
  }
  return (
    <section className="min-w-0">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold sm:text-2xl">Clinical library</h2>
          <p className="mt-1 hidden text-sm text-slate-600 sm:block">
            Manage the entries your team uses during visits.
          </p>
        </div>
        <button
          type="button"
          onClick={applyDefaults}
          disabled={applying}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-brand-800 shadow-sm hover:bg-brand-50"
        >
          {applying ? <Loader className="size-4" /> : <FiDatabase />}
          {applying ? 'Applying…' : 'Defaults'}
        </button>
      </header>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <CategoryTabs active={current.type} select={select} />
        <div role="tabpanel" id="clinical-panel" aria-labelledby={'tab-' + current.type}>
          <SettingList key={current.type} category={current} revision={revision} />
        </div>
      </div>
    </section>
  );
}

function CategoryTabs({
  active,
  select,
}: {
  active: SettingType;
  select: (type: SettingType) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useLayoutEffect(() => {
    const list = rail.current!;
    const tab = list.querySelector<HTMLElement>('[aria-selected="true"]')!;
    function measure() {
      const left = list.scrollLeft > 1;
      const right = list.scrollWidth - list.clientWidth - list.scrollLeft > 1;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    }
    function reveal() {
      list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
      measure();
    }
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    list.addEventListener('scroll', measure);
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', measure);
    };
  }, [active]);
  function move(direction: number) {
    const list = rail.current!;
    list.scrollBy({
      left: direction * list.clientWidth * 0.8,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }
  const arrow =
    'grid w-11 shrink-0 place-items-center text-brand-800 hover:bg-brand-50 disabled:text-slate-300 disabled:hover:bg-white';
  const overflow = edges.left || edges.right;
  return (
    <div className="flex border-b border-slate-200">
      {overflow && (
        <button
          type="button"
          className={arrow + ' border-r border-slate-100'}
          disabled={!edges.left}
          aria-label="Scroll tabs left"
          onClick={() => move(-1)}
        >
          <FiChevronLeft />
        </button>
      )}
      <div
        ref={rail}
        role="tablist"
        aria-label="Clinical categories"
        className="app-tab-scroll relative flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain"
      >
        {settingTabs.map(({ type, label }, index) => (
          <button
            type="button"
            key={type}
            id={'tab-' + type}
            role="tab"
            aria-controls="clinical-panel"
            aria-selected={active === type}
            tabIndex={active === type ? 0 : -1}
            onClick={() => select(type)}
            onKeyDown={(event) => {
              const n = settingTabs.length;
              const target = (
                {
                  ArrowLeft: (index + n - 1) % n,
                  ArrowRight: (index + 1) % n,
                  Home: 0,
                  End: n - 1,
                } as Record<string, number>
              )[event.key];
              if (target === undefined) return;
              event.preventDefault();
              const next = settingTabs[target]!;
              document.getElementById('tab-' + next.type)?.focus({ preventScroll: true });
              select(next.type);
            }}
            className={
              'h-12 shrink-0 grow whitespace-nowrap border-b-2 px-3 text-sm font-medium focus-visible:-outline-offset-2 ' +
              (active === type
                ? 'border-brand-700 bg-brand-50 font-semibold text-brand-800'
                : 'border-transparent text-slate-600 hover:bg-slate-50 hover:text-brand-700')
            }
          >
            {label}
          </button>
        ))}
      </div>
      {overflow && (
        <button
          type="button"
          className={arrow + ' border-l border-slate-100'}
          disabled={!edges.right}
          aria-label="Scroll tabs right"
          onClick={() => move(1)}
        >
          <FiChevronRight />
        </button>
      )}
    </div>
  );
}

function SettingList({ category, revision }: { category: Category; revision: number }) {
  const { type, label, single, Icon } = category;
  const [entries, setEntries] = useState<ClinicalSetting[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<{ mode: 'add' | 'edit' | 'view'; item?: ClinicalSetting }>();
  const showError = useToastStore((s) => s.error);
  const showSuccess = useToastStore((s) => s.success);
  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const { data } = await clinicalSettingsApi.list(type, '', false);
      setEntries(data.settings);
    } catch (error) {
      setFailed(true);
      showError(getApiErrorMessage(error, 'Unable to load entries.'));
    } finally {
      setLoading(false);
    }
  }, [type, showError]);
  useEffect(() => {
    void load();
  }, [load, revision]);
  const term = query.trim().toLowerCase();
  const matches = entries.filter(
    (item) =>
      (filter === 'all' || item.isActive === (filter === 'active')) &&
      (!term ||
        [settingTitle(item), summary(item), item.description, item.defaultInstruction].some(
          (text) => text?.toLowerCase().includes(term),
        )),
  );
  const current = Math.min(page, Math.max(1, Math.ceil(matches.length / pageSize)));
  const rows = matches.slice((current - 1) * pageSize, current * pageSize);
  function reset() {
    setQuery('');
    setFilter('all');
    setPage(1);
  }
  async function toggle(item: ClinicalSetting) {
    const action = item.isActive ? 'Deactivate' : 'Reactivate';
    if (busy || !window.confirm(action + ' “' + settingTitle(item) + '”?')) return;
    setBusy(true);
    try {
      const { data } = await clinicalSettingsApi.update(type, item.id, {
        isActive: !item.isActive,
      });
      setEntries((items) =>
        items.map((entry) =>
          entry.id === item.id ? { ...entry, isActive: data.setting.isActive } : entry,
        ),
      );
      showSuccess(item.isActive ? 'Entry deactivated' : 'Entry reactivated');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to change status.'));
    } finally {
      setBusy(false);
    }
  }
  function saved(item: ClinicalSetting) {
    const editing = dialog?.mode === 'edit';
    const updated = editing
      ? entries.map((entry) => (entry.id === item.id ? item : entry))
      : [item, ...entries];
    updated.sort((a, b) => (a.displayOrder ?? -1) - (b.displayOrder ?? -1));
    setEntries(updated);
    reset();
    setPage(Math.floor(updated.findIndex((entry) => entry.id === item.id) / pageSize) + 1);
    setDialog(undefined);
    showSuccess(editing ? 'Changes saved' : 'Entry added');
  }
  return (
    <section>
      <header className="space-y-4 p-3 sm:p-4 xl:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-2 text-lg font-bold">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-700 max-[360px]:hidden">
              <Icon aria-hidden="true" />
            </span>
            {label}
            {loading ? (
              <Loader className="size-4" />
            ) : (
              <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-900">
                {matches.length}
              </span>
            )}
          </h2>
          <button
            type="button"
            aria-label={'Add ' + single}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800"
            onClick={() => setDialog({ mode: 'add' })}
          >
            <AddIcon />
            Add<span className="hidden xl:inline">{single}</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <FiSearch className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-500" />
            <input
              aria-label={'Search ' + label}
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder={'Search ' + label.toLowerCase()}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-sm"
            />
          </label>
          <div
            role="group"
            aria-label="Filter by status"
            className="flex flex-auto gap-1 rounded-xl bg-slate-100 p-1 sm:flex-none"
          >
            {['All', 'Active', 'Inactive'].map((text) => (
              <button
                type="button"
                key={text}
                aria-pressed={filter === text.toLowerCase()}
                className="min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-brand-800 aria-pressed:shadow-sm"
                onClick={() => {
                  setFilter(text.toLowerCase());
                  setPage(1);
                }}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      </header>
      <table
        aria-label={label}
        aria-busy={loading}
        className="w-full table-fixed text-left text-sm wrap-anywhere"
      >
        <thead className="border-y border-slate-200 text-xs text-slate-600">
          <tr>
            <th scope="col" className="align-middle! px-3 py-3 sm:px-4">
              {type === 'FREQUENCY' ? 'Code' : type === 'ADVICE' ? 'Advice' : 'Name'}
            </th>
            <th scope="col" className="align-middle! hidden w-[25%] py-3 pr-3 xl:table-cell">
              {type === 'MEDICINE'
                ? 'Generic / strength'
                : type === 'TREATMENT'
                  ? 'Default charge'
                  : type === 'ALLERGY'
                    ? 'Type'
                    : type === 'PRESET'
                      ? 'Follow-up'
                      : type === 'ADVICE'
                        ? 'Category'
                        : 'Description'}
            </th>
            <th scope="col" className="align-middle! hidden w-16 text-center xl:table-cell">
              Order
            </th>
            <th scope="col" className="align-middle! hidden w-24 sm:table-cell">
              Status
            </th>
            <th scope="col" className="align-middle! w-[8.5rem] text-center sm:w-36">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr
              key={item.id}
              className="border-t border-slate-100 [&>td]:border-b [&>td]:border-slate-100"
            >
              <td className="px-3 py-3 align-middle! sm:px-4">
                <span className="line-clamp-2 font-semibold">{settingTitle(item)}</span>
                {summary(item) && (
                  <span className="mt-0.5 line-clamp-2 text-xs text-slate-500 xl:hidden">
                    {summary(item)}
                  </span>
                )}
                <div className="mt-1 sm:hidden">
                  <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
                    {item.isActive ? 'Active' : 'Inactive'}
                  </StatusBadge>
                </div>
              </td>
              <td className="hidden py-3 pr-3 align-middle! text-slate-600 xl:table-cell">
                <span className="line-clamp-2">{summary(item) || '—'}</span>
              </td>
              <td className="hidden text-center align-middle! text-slate-500 tabular-nums xl:table-cell">
                {item.displayOrder ?? '—'}
              </td>
              <td className="hidden align-middle! sm:table-cell">
                <StatusBadge tone={item.isActive ? 'success' : 'neutral'}>
                  {item.isActive ? 'Active' : 'Inactive'}
                </StatusBadge>
              </td>
              <td className="align-middle!">
                <div className="flex items-center justify-center">
                  <ViewAction
                    label={'View ' + single}
                    onClick={() => setDialog({ mode: 'view', item })}
                  />
                  <IconButton
                    label={'Edit ' + single}
                    tone="primary"
                    onClick={() => setDialog({ mode: 'edit', item })}
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    label={(item.isActive ? 'Deactivate ' : 'Reactivate ') + single}
                    tone={item.isActive ? 'danger' : 'primary'}
                    onClick={() => void toggle(item)}
                  >
                    <FiPower aria-hidden="true" />
                  </IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div
          className="border-t border-slate-100 px-4 py-10 text-center text-sm text-slate-500"
          role="status"
        >
          {loading
            ? 'Loading entries…'
            : failed
              ? 'Unable to load entries.'
              : term || filter !== 'all'
                ? 'No matching entries.'
                : 'No entries yet.'}
          {!loading && (failed || term || filter !== 'all') && (
            <button
              className="mx-auto block min-h-11 font-semibold text-brand-700"
              type="button"
              onClick={failed ? load : reset}
            >
              {failed ? 'Retry' : 'Clear filters'}
            </button>
          )}
        </div>
      )}
      {matches.length > pageSize && (
        <Pagination
          currentPage={current}
          totalItems={matches.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}
      {dialog && (
        <SettingDialog
          type={type}
          single={single}
          mode={dialog.mode}
          item={dialog.item}
          onClose={() => setDialog(undefined)}
          onEdit={() => setDialog({ ...dialog, mode: 'edit' })}
          onSaved={saved}
        />
      )}
    </section>
  );
}

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaArrowLeft,
  FaArrowRight,
  FaCalendarAlt,
  FaClipboardList,
  FaClock,
  FaFileMedicalAlt,
  FaHistory,
  FaNotesMedical,
  FaPills,
  FaRegCheckSquare,
  FaStethoscope,
} from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';

import { AddIcon, DeleteIcon } from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import {
  appointmentsApi,
  clinicalSettingsApi,
  patientsApi,
  visitsApi,
  type AppointmentOptions,
  type ClinicalItem,
  type ClinicalSetting,
  type MedicineLine,
  type Patient,
  type PatientAllergy,
  type Visit,
} from '../infrastructure/clinical.api';

type VisitForm = {
  historyNotes: string;
  examination: {
    generalNotes: string;
    inspectionNotes: string;
    inspectionFindingIds: string[];
    drePerformed: boolean;
    dreNotes: string;
    dreFindingIds: string[];
    proctoscopyPerformed: boolean;
    proctoscopyNotes: string;
    proctoscopyFindingIds: string[];
    diagnosisLocationId: string;
    diagnosisLocationNotes: string;
    findings: string;
  };
  complaints: ClinicalItem[];
  diagnoses: ClinicalItem[];
  medicines: MedicineLine[];
  treatments: ClinicalItem[];
  advice: ClinicalItem[];
  allergyIds: string[];
  followUp: {
    followUpRequired: boolean;
    followUpDate: string;
    followUpAfterDays?: number;
    followUpNotes: string;
  };
};

const emptyItem: ClinicalItem = { customText: '', duration: '', notes: '' };
const emptyMedicine: MedicineLine = { medicineName: '', strength: '', dosage: '', frequencyText: '', duration: '', instruction: '' };

const emptyForm: VisitForm = {
  historyNotes: '',
  examination: {
    generalNotes: '',
    inspectionNotes: '',
    inspectionFindingIds: [],
    drePerformed: false,
    dreNotes: '',
    dreFindingIds: [],
    proctoscopyPerformed: false,
    proctoscopyNotes: '',
    proctoscopyFindingIds: [],
    diagnosisLocationId: '',
    diagnosisLocationNotes: '',
    findings: '',
  },
  complaints: [emptyItem],
  diagnoses: [emptyItem],
  medicines: [emptyMedicine],
  treatments: [emptyItem],
  advice: [emptyItem],
  allergyIds: [],
  followUp: { followUpRequired: false, followUpDate: '', followUpAfterDays: undefined, followUpNotes: '' },
};

type WorkspaceStep = 'OBSERVATION' | 'EXAMINATION' | 'TREATMENT';
type ExaminationMultiKey = 'inspectionFindingIds' | 'dreFindingIds' | 'proctoscopyFindingIds';

const titleForSetting = (setting: ClinicalSetting) => setting.name ?? setting.medicineName ?? setting.advice ?? setting.code ?? '';
const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();
const patientInitials = (patient: Patient) =>
  `${patient.firstName[0] ?? ''}${patient.lastName?.[0] ?? ''}`.toUpperCase() || 'PT';
const settingKey = (section: 'complaints' | 'diagnoses' | 'treatments' | 'advice') => `${section}-custom`;
const clinicalItemText = (items?: Array<{ customText?: string; masterId?: string }>) =>
  items
    ?.map((item) => item.customText?.trim() || (item.masterId ? 'Selected master' : ''))
    .filter(Boolean)
    .join(', ') || '-';
const formatVisitDate = (date?: string) => (date ? new Date(date).toLocaleDateString() : '-');
const stringArrayFromUnknown = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
const stringFromUnknown = (value: unknown) => (typeof value === 'string' ? value : value ? String(value) : '');
const filterSettings = (options: ClinicalSetting[], search: string, limit = 8) => {
  const query = search.trim().toLowerCase();

  if (query.length < 2) {
    return [];
  }

  return options.filter((option) => titleForSetting(option).toLowerCase().includes(query)).slice(0, limit);
};

export const VisitWorkspacePage = () => {
  const { visitId } = useParams();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<Visit>();
  const [patient, setPatient] = useState<Patient>();
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [previousVisits, setPreviousVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<AppointmentOptions>({ branches: [], doctors: [], patients: [] });
  const [masters, setMasters] = useState<Record<string, ClinicalSetting[]>>({});
  const [form, setForm] = useState<VisitForm>(emptyForm);
  const [step, setStep] = useState<WorkspaceStep>('OBSERVATION');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [clinicalSearch, setClinicalSearch] = useState<Record<'complaints' | 'diagnoses' | 'treatments' | 'advice', string>>({
    complaints: '',
    diagnoses: '',
    treatments: '',
    advice: '',
  });
  const [examinationSearch, setExaminationSearch] = useState<Record<ExaminationMultiKey, string>>({
    inspectionFindingIds: '',
    dreFindingIds: '',
    proctoscopyFindingIds: '',
  });
  const [medicineSearch, setMedicineSearch] = useState<string[]>(['']);
  const showSuccess = useToastStore((state) => state.success);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    if (!visitId) {
      return;
    }

    try {
      const visitResponse = await visitsApi.get(visitId);
      const currentVisit = visitResponse.data.visit;
      const [
        patientResponse,
        previousVisitsResponse,
        optionsResponse,
        complaints,
        diagnoses,
        medicines,
        treatments,
        advice,
        frequencies,
        inspection,
        dre,
        proctoscopy,
        locations,
      ] = await Promise.all([
        patientsApi.get(currentVisit.patientId),
        visitsApi.listByPatient(currentVisit.patientId),
        appointmentsApi.options(),
        clinicalSettingsApi.list('COMPLAINT'),
        clinicalSettingsApi.list('DIAGNOSIS'),
        clinicalSettingsApi.list('MEDICINE'),
        clinicalSettingsApi.list('TREATMENT'),
        clinicalSettingsApi.list('ADVICE'),
        clinicalSettingsApi.list('FREQUENCY'),
        clinicalSettingsApi.list('EXAMINATION_INSPECTION'),
        clinicalSettingsApi.list('EXAMINATION_DRE'),
        clinicalSettingsApi.list('EXAMINATION_PROCTOSCOPY'),
        clinicalSettingsApi.list('EXAMINATION_LOCATION'),
      ]);

      setVisit(currentVisit);
      setPatient(patientResponse.data.patient);
      setAllergies(patientResponse.data.allergies);
      setPreviousVisits(previousVisitsResponse.data.visits.filter((item) => item.id !== currentVisit.id));
      setOptions(optionsResponse.data);
      setMasters({
        COMPLAINT: complaints.data.settings,
        DIAGNOSIS: diagnoses.data.settings,
        MEDICINE: medicines.data.settings,
        TREATMENT: treatments.data.settings,
        ADVICE: advice.data.settings,
        FREQUENCY: frequencies.data.settings,
        EXAMINATION_INSPECTION: inspection.data.settings,
        EXAMINATION_DRE: dre.data.settings,
        EXAMINATION_PROCTOSCOPY: proctoscopy.data.settings,
        EXAMINATION_LOCATION: locations.data.settings,
      });
      setForm({
        historyNotes: currentVisit.historyNotes ?? '',
        examination: {
          generalNotes: String(currentVisit.examination?.generalNotes ?? ''),
          inspectionNotes: String(currentVisit.examination?.inspectionNotes ?? ''),
          inspectionFindingIds: stringArrayFromUnknown(currentVisit.examination?.inspectionFindingIds),
          drePerformed: Boolean(currentVisit.examination?.drePerformed),
          dreNotes: String(currentVisit.examination?.dreNotes ?? ''),
          dreFindingIds: stringArrayFromUnknown(currentVisit.examination?.dreFindingIds),
          proctoscopyPerformed: Boolean(currentVisit.examination?.proctoscopyPerformed),
          proctoscopyNotes: String(currentVisit.examination?.proctoscopyNotes ?? ''),
          proctoscopyFindingIds: stringArrayFromUnknown(currentVisit.examination?.proctoscopyFindingIds),
          diagnosisLocationId: stringFromUnknown(currentVisit.examination?.diagnosisLocationId),
          diagnosisLocationNotes: String(currentVisit.examination?.diagnosisLocationNotes ?? ''),
          findings: String(currentVisit.examination?.findings ?? ''),
        },
        complaints: currentVisit.complaints?.length ? currentVisit.complaints : [emptyItem],
        diagnoses: currentVisit.diagnoses?.length ? currentVisit.diagnoses : [emptyItem],
        medicines: currentVisit.medicines?.length ? currentVisit.medicines : [emptyMedicine],
        treatments: currentVisit.treatments?.length ? currentVisit.treatments : [emptyItem],
        advice: currentVisit.advice?.length ? currentVisit.advice : [emptyItem],
        allergyIds: currentVisit.allergyIds ?? [],
        followUp: {
          followUpRequired: currentVisit.followUp?.followUpRequired ?? false,
          followUpDate: currentVisit.followUp?.followUpDate?.slice(0, 10) ?? '',
          followUpAfterDays: currentVisit.followUp?.followUpAfterDays,
          followUpNotes: currentVisit.followUp?.followUpNotes ?? '',
        },
      });
      setMedicineSearch((currentVisit.medicines?.length ? currentVisit.medicines : [emptyMedicine]).map((medicine) => medicine.medicineName));
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load visit.'));
    }
  }, [visitId, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const masterOptions = useMemo(
    () => ({
      complaints: masters.COMPLAINT ?? [],
      diagnoses: masters.DIAGNOSIS ?? [],
      medicines: masters.MEDICINE ?? [],
      treatments: masters.TREATMENT ?? [],
      advice: masters.ADVICE ?? [],
      frequencies: masters.FREQUENCY ?? [],
      inspection: masters.EXAMINATION_INSPECTION ?? [],
      dre: masters.EXAMINATION_DRE ?? [],
      proctoscopy: masters.EXAMINATION_PROCTOSCOPY ?? [],
      locations: masters.EXAMINATION_LOCATION ?? [],
    }),
    [masters],
  );

  const branchName = options.branches.find((branch) => branch.id === visit?.branchId)?.name ?? '-';
  const doctorName = options.doctors.find((doctor) => doctor.id === visit?.doctorId)?.name ?? '-';

  const payload = (): Partial<Visit> => ({
    historyNotes: form.historyNotes.trim() || undefined,
    examination: {
      ...form.examination,
      inspectionNotes: form.examination.inspectionNotes.trim() || undefined,
      dreNotes: form.examination.dreNotes.trim() || undefined,
      proctoscopyNotes: form.examination.proctoscopyNotes.trim() || undefined,
      diagnosisLocationId: form.examination.diagnosisLocationId || undefined,
      diagnosisLocationNotes: form.examination.diagnosisLocationNotes.trim() || undefined,
      generalNotes: form.examination.generalNotes.trim() || undefined,
      findings: form.examination.findings.trim() || undefined,
    },
    complaints: form.complaints.filter((item) => item.masterId || item.customText?.trim()),
    diagnoses: form.diagnoses.filter((item) => item.masterId || item.customText?.trim()),
    medicines: form.medicines.filter((item) => item.medicineName.trim()),
    treatments: form.treatments.filter((item) => item.masterId || item.customText?.trim()),
    advice: form.advice.filter((item) => item.masterId || item.customText?.trim()),
    allergyIds: form.allergyIds,
    followUp: {
      ...form.followUp,
      followUpDate: form.followUp.followUpDate || undefined,
    },
  });

  const validateMedicineRows = () => {
    const errors: Record<string, string> = {};

    form.medicines.forEach((medicine, index) => {
      if (!medicine.medicineName.trim()) {
        return;
      }

      if (!medicine.dosage.trim()) {
        errors[`medicine-${index}-dosage`] = 'Dosage is required';
      }

      if (!medicine.frequencyText.trim()) {
        errors[`medicine-${index}-frequencyText`] = 'Frequency is required';
      }

      if (!medicine.duration.trim()) {
        errors[`medicine-${index}-duration`] = 'Duration is required';
      }
    });

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const saveVisit = async (complete = false) => {
    if (!visitId || !validateMedicineRows()) {
      return;
    }

    try {
      const response = complete ? await visitsApi.complete(visitId, payload()) : await visitsApi.update(visitId, payload());
      setVisit(response.data.visit);
      showSuccess(complete ? 'Visit completed successfully' : 'Visit saved successfully');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save visit.'));
    }
  };

  const updateItem = (section: 'complaints' | 'diagnoses' | 'treatments' | 'advice', index: number, item: ClinicalItem) => {
    setForm((current) => ({
      ...current,
      [section]: current[section].map((currentItem, itemIndex) => (itemIndex === index ? item : currentItem)),
    }));
  };

  const toggleMasterItem = (
    section: 'complaints' | 'diagnoses' | 'treatments' | 'advice',
    masterId: string,
    checked: boolean,
  ) => {
    setForm((current) => {
      const currentItems = current[section];

      return {
        ...current,
        [section]: checked
          ? [...currentItems, { masterId }]
          : currentItems.filter((item) => item.masterId !== masterId),
      };
    });
  };

  const updateMedicine = (index: number, medicine: MedicineLine) => {
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[`medicine-${index}-dosage`];
      delete next[`medicine-${index}-frequencyText`];
      delete next[`medicine-${index}-duration`];
      return next;
    });
    setForm((current) => ({
      ...current,
      medicines: current.medicines.map((currentMedicine, itemIndex) => (itemIndex === index ? medicine : currentMedicine)),
    }));
  };

  const selectMedicine = (index: number, medicineId: string) => {
    const master = masterOptions.medicines.find((item) => item.id === medicineId);
    const frequency = masterOptions.frequencies.find((item) => item.id === master?.defaultFrequencyId);

    updateMedicine(index, {
      medicineId: master?.id,
      medicineName: master?.medicineName ?? '',
      strength: master?.strength ?? '',
      dosage: master?.defaultDosage ?? '',
      frequencyId: frequency?.id,
      frequencyText: frequency?.code ?? '',
      duration: master?.defaultDuration ?? '',
      instruction: master?.defaultInstruction ?? '',
    });
    setMedicineSearch((current) => current.map((value, itemIndex) => (itemIndex === index ? master?.medicineName ?? '' : value)));
  };

  const addRow = (section: 'complaints' | 'diagnoses' | 'treatments' | 'advice' | 'medicines') => {
    setForm((current) => ({
      ...current,
      [section]: [...current[section], section === 'medicines' ? emptyMedicine : emptyItem],
    }));
    if (section === 'medicines') {
      setMedicineSearch((current) => [...current, '']);
    }
  };

  const removeRow = (section: 'complaints' | 'diagnoses' | 'treatments' | 'advice' | 'medicines', index: number) => {
    setForm((current) => ({
      ...current,
      [section]: current[section].filter((_, itemIndex) => itemIndex !== index),
    }));
    if (section === 'medicines') {
      setMedicineSearch((current) => current.filter((_, itemIndex) => itemIndex !== index));
    }
  };

  const toggleExaminationFinding = (field: ExaminationMultiKey, settingId: string) => {
    setForm((current) => {
      const selected = current.examination[field];

      return {
        ...current,
        examination: {
          ...current.examination,
          [field]: selected.includes(settingId) ? selected.filter((id) => id !== settingId) : [...selected, settingId],
        },
      };
    });
  };

  const renderFindingSearch = (field: ExaminationMultiKey, options: ClinicalSetting[], label: string) => {
    const selectedIds = form.examination[field];
    const search = examinationSearch[field];
    const results = filterSettings(options, search, 7).filter((option) => !selectedIds.includes(option.id));

    return (
      <div>
        <input
          className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          onChange={(event) => setExaminationSearch((current) => ({ ...current, [field]: event.target.value }))}
          placeholder={`Search ${label.toLowerCase()} to add...`}
          type="search"
          value={search}
        />
        {results.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {results.map((option) => (
              <button className="h-8 rounded-md bg-slate-50 px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50 hover:text-teal-800" key={option.id} onClick={() => toggleExaminationFinding(field, option.id)} type="button">
                + {titleForSetting(option)}
              </button>
            ))}
          </div>
        ) : search.trim().length >= 2 ? (
          <p className="mt-2 text-sm text-slate-500">No matching {label.toLowerCase()} found.</p>
        ) : null}
        {selectedIds.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {selectedIds.map((id) => {
              const option = options.find((item) => item.id === id);

              return (
                <button className="inline-flex h-8 items-center gap-2 rounded-md bg-teal-50 px-3 text-sm font-semibold text-teal-800" key={id} onClick={() => toggleExaminationFinding(field, id)} type="button">
                  {option ? titleForSetting(option) : 'Selected master'}
                  <span className="text-teal-600">Remove</span>
                </button>
              );
            })}
          </div>
        ) : null}
        {!options.length ? <p className="mt-2 text-sm text-amber-700">No masters found. Seed defaults from Clinical Settings.</p> : null}
      </div>
    );
  };

  const renderClinicalSection = (
    title: string,
    section: 'complaints' | 'diagnoses' | 'treatments' | 'advice',
    options: ClinicalSetting[],
  ) => {
    const selectedMasterItems = form[section].filter((item) => item.masterId);
    const search = clinicalSearch[section];
    const results = filterSettings(options, search);

    return (
      <section className="bg-white px-3 py-3 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          <button className="inline-flex h-8 items-center gap-2 rounded-md bg-teal-100 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-200" onClick={() => addRow(section)} type="button"><AddIcon /> Custom</button>
        </div>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <input
            className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            onChange={(event) => setClinicalSearch((current) => ({ ...current, [section]: event.target.value }))}
            placeholder={`Search ${title.toLowerCase()} to add...`}
            type="search"
            value={search}
          />
          {!options.length ? (
            <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No active {title.toLowerCase()} master found. You can still enter custom text.
            </div>
          ) : null}
          {results.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {results.map((option) => {
                const selected = selectedMasterItems.some((item) => item.masterId === option.id);

                return (
                  <button
                    className={`h-8 rounded-md px-3 text-sm font-medium ring-1 ${selected ? 'bg-teal-700 text-white ring-teal-700' : 'bg-slate-50 text-slate-700 ring-slate-200 hover:bg-teal-50 hover:text-teal-800'}`}
                    key={option.id}
                    onClick={() => toggleMasterItem(section, option.id, !selected)}
                    type="button"
                  >
                    {selected ? 'Selected: ' : '+ '}
                    {titleForSetting(option)}
                  </button>
                );
              })}
            </div>
          ) : search.trim().length >= 2 ? (
            <p className="mt-2 text-sm text-slate-500">No matching {title.toLowerCase()} found.</p>
          ) : null}
          {selectedMasterItems.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedMasterItems.map((item) => {
                const master = options.find((option) => option.id === item.masterId);

                return (
                  <button className="inline-flex h-8 items-center gap-2 rounded-md bg-teal-50 px-3 text-sm font-semibold text-teal-800" key={item.masterId} onClick={() => toggleMasterItem(section, item.masterId!, false)} type="button">
                    {master ? titleForSetting(master) : 'Selected master'}
                    <span className="text-teal-600">Remove</span>
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="mt-3 space-y-2">
            {form[section].map((item, index) => item.masterId ? null : (
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 bg-slate-50 p-2" key={`${settingKey(section)}-${index}`}>
                <input className="h-9 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm" placeholder={`Custom ${title.toLowerCase()}`} value={item.customText ?? ''} onChange={(event) => updateItem(section, index, { ...item, customText: event.target.value })} />
                <button className="row-span-2 grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50" aria-label={`Remove ${title}`} onClick={() => removeRow(section, index)} type="button"><DeleteIcon /></button>
                <input className="h-9 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm" placeholder="Duration / notes" value={item.notes ?? item.duration ?? ''} onChange={(event) => updateItem(section, index, { ...item, notes: event.target.value })} />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  };

  if (!visit || !patient) {
    return <p className="text-sm text-slate-500">Loading visit workspace...</p>;
  }

  const isCompleted = visit.status === 'COMPLETED';
  const steps: Array<{ key: WorkspaceStep; label: string; short: string }> = [
    { key: 'OBSERVATION', label: 'Observation', short: 'O' },
    { key: 'EXAMINATION', label: 'Examination', short: 'E' },
    { key: 'TREATMENT', label: 'Treatment', short: 'T' },
  ];
  const stepIndex = steps.findIndex((item) => item.key === step);
  const activeAllergyText = allergies.map((allergy) => allergy.customName ?? allergy.allergyMasterId).filter(Boolean).join(', ');

  const goToNextStep = () => {
    const nextStep = steps[stepIndex + 1];
    if (nextStep) {
      setStep(nextStep.key);
    }
  };

  const goToPreviousStep = () => {
    const previousStep = steps[stepIndex - 1];
    if (previousStep) {
      setStep(previousStep.key);
    }
  };

  const renderPreviousVisits = () => (
    <aside className="bg-white px-3 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900"><FaHistory className="text-slate-500" aria-hidden="true" /> Previous Visits</h2>
        <button className="rounded-md px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50" onClick={() => navigate(`/app/patients/${patient.id}`)} type="button">View All</button>
      </div>
      <div className="mt-2 divide-y divide-slate-100">
        {previousVisits.slice(0, 6).map((item, index) => (
          <button
            className={`grid w-full grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-1.5 px-1.5 py-2 text-left text-xs hover:bg-slate-50 ${index === 0 ? 'bg-teal-50 text-teal-900' : ''}`}
            key={item.id}
            onClick={() => navigate(`/app/visits/${item.id}`)}
            type="button"
          >
            <span className="text-slate-500">{formatVisitDate(item.createdAt)}</span>
            <span className="min-w-0">
              <span className="block truncate font-semibold text-slate-900">{clinicalItemText(item.diagnoses)}</span>
              <span className="block truncate text-[11px] text-slate-500">{item.visitType}</span>
            </span>
            <FaArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          </button>
        ))}
        {!previousVisits.length ? <p className="py-3 text-sm text-slate-500">No previous visits found.</p> : null}
      </div>
    </aside>
  );

  const renderObservationStep = () => (
    <div className="space-y-3">
      <div id="observations">{renderClinicalSection('Complaints', 'complaints', masterOptions.complaints)}</div>
      <section className="bg-white px-3 py-3 sm:px-4">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800"><FaClipboardList className="text-slate-500" aria-hidden="true" /> History</h2>
        <textarea
          className="mt-3 min-h-20 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          placeholder="Past history, current illness, previous surgery, or relevant medical notes"
          value={form.historyNotes}
          onChange={(event) => setForm((current) => ({ ...current, historyNotes: event.target.value }))}
        />
      </section>
      <section className="bg-rose-50 px-3 py-3 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-rose-800">Allergies <span className="font-normal text-rose-700">(Patient Level)</span></h2>
          <span className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-rose-600">{allergies.length} recorded</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {allergies.length ? allergies.map((allergy) => (
            <label className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm text-rose-700" key={allergy.id}>
              <input checked={form.allergyIds.includes(allergy.id)} type="checkbox" onChange={(event) => setForm((current) => ({ ...current, allergyIds: event.target.checked ? [...current.allergyIds, allergy.id] : current.allergyIds.filter((id) => id !== allergy.id) }))} />
              {allergy.customName ?? allergy.allergyMasterId} ({allergy.type})
            </label>
          )) : <p className="text-sm text-rose-700">No active allergies recorded.</p>}
        </div>
      </section>
    </div>
  );

  const renderExaminationStep = () => (
    <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="bg-white px-3 py-3 sm:px-4">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800"><FaStethoscope className="text-slate-500" aria-hidden="true" /> Examination</h2>
        <div className="mt-3 grid gap-3 xl:grid-cols-2">
          <div className="bg-slate-50 p-3">
            <p className="mb-2 text-sm font-semibold text-slate-800">Inspection</p>
            {renderFindingSearch('inspectionFindingIds', masterOptions.inspection, 'Inspection')}
            <input className="mt-3 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" placeholder="Additional notes (if any)..." value={form.examination.inspectionNotes} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, inspectionNotes: event.target.value } }))} />
          </div>
          <div className="bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">DRE (Digital Rectal Examination)</p>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500"><input checked={form.examination.drePerformed} type="checkbox" onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, drePerformed: event.target.checked } }))} />Performed</label>
            </div>
            {renderFindingSearch('dreFindingIds', masterOptions.dre, 'DRE')}
            <input className="mt-3 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" placeholder="Additional notes (if any)..." value={form.examination.dreNotes} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, dreNotes: event.target.value } }))} />
          </div>
          <div className="bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-800">Proctoscopy</p>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500"><input checked={form.examination.proctoscopyPerformed} type="checkbox" onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, proctoscopyPerformed: event.target.checked } }))} />Performed</label>
            </div>
            {renderFindingSearch('proctoscopyFindingIds', masterOptions.proctoscopy, 'Proctoscopy')}
            <div className="mt-3 grid gap-2">
              <select className="h-9 rounded-md border border-slate-300 px-3 text-sm" value={form.examination.diagnosisLocationId} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, diagnosisLocationId: event.target.value } }))}>
                <option value="">Select location</option>
                {masterOptions.locations.map((location) => <option key={location.id} value={location.id}>{titleForSetting(location)}</option>)}
              </select>
              <input className="h-9 rounded-md border border-slate-300 px-3 text-sm" placeholder="Location notes (if any)..." value={form.examination.diagnosisLocationNotes} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, diagnosisLocationNotes: event.target.value } }))} />
            </div>
            <input className="mt-3 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" placeholder="Additional proctoscopy notes (if any)..." value={form.examination.proctoscopyNotes} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, proctoscopyNotes: event.target.value } }))} />
          </div>
          <div className="bg-slate-50 p-3">
            <p className="mb-2 text-sm font-semibold text-slate-800">General Clinical Findings</p>
            <textarea className="min-h-16 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Additional examination findings (if any)..." value={form.examination.generalNotes} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, generalNotes: event.target.value } }))} />
            <textarea className="mt-3 min-h-16 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" placeholder="Final examination findings" value={form.examination.findings} onChange={(event) => setForm((current) => ({ ...current, examination: { ...current.examination, findings: event.target.value } }))} />
          </div>
        </div>
      </section>
      <div className="space-y-3">
        <section className="bg-white px-3 py-3 sm:px-4">
          <h2 className="text-base font-semibold text-slate-800">Clinical Diagram</h2>
          <div className="mt-3 grid min-h-56 place-items-center rounded-md bg-gradient-to-br from-slate-50 to-teal-50 px-4 text-center text-sm text-slate-600 ring-1 ring-slate-100">
            <div>
              <FaNotesMedical className="mx-auto h-8 w-8 text-teal-700" aria-hidden="true" />
              <p className="mt-2 font-semibold text-slate-800">Diagram Marking</p>
              <p className="mt-1">Marking canvas can be connected here when image annotation is added.</p>
            </div>
          </div>
        </section>
        <div id="diagnosis">{renderClinicalSection('Diagnosis', 'diagnoses', masterOptions.diagnoses)}</div>
      </div>
    </div>
  );

  const renderTreatmentStep = () => (
    <div className="space-y-3">
      <div id="treatment">{renderClinicalSection('Treatment', 'treatments', masterOptions.treatments)}</div>
      <section className="bg-white px-3 py-3 sm:px-4" id="prescription">
        <div className="flex items-center justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800"><FaPills className="text-slate-500" aria-hidden="true" /> Prescription</h2>
          <button className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-100 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-200" onClick={() => addRow('medicines')} type="button"><AddIcon /> Add Medicine</button>
        </div>
        <div className="mt-3 overflow-x-auto border-y border-slate-200">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Medicine</th>
                <th className="px-3 py-2">Strength</th>
                <th className="px-3 py-2">Dosage</th>
                <th className="px-3 py-2">Frequency</th>
                <th className="px-3 py-2">Duration</th>
                <th className="px-3 py-2">Instruction</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {form.medicines.map((medicine, index) => (
                <tr className="border-t border-slate-100" key={index}>
                  <td className="px-3 py-2 text-slate-500">{index + 1}</td>
                  <td className="px-3 py-2">
                    <input
                      className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm"
                      onChange={(event) => {
                        setMedicineSearch((current) => current.map((value, itemIndex) => (itemIndex === index ? event.target.value : value)));
                        updateMedicine(index, { ...medicine, medicineId: undefined, medicineName: event.target.value });
                      }}
                      placeholder="Search / custom medicine"
                      value={medicineSearch[index] ?? medicine.medicineName}
                    />
                    {filterSettings(masterOptions.medicines, medicineSearch[index] ?? '').length ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {filterSettings(masterOptions.medicines, medicineSearch[index] ?? '', 4).map((item) => (
                          <button className="rounded bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100" key={item.id} onClick={() => selectMedicine(index, item.id)} type="button">
                            + {item.medicineName}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-3 py-2"><input className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Strength" value={medicine.strength ?? ''} onChange={(event) => updateMedicine(index, { ...medicine, strength: event.target.value })} /></td>
                  <td className="px-3 py-2"><input className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Dosage" value={medicine.dosage} onChange={(event) => updateMedicine(index, { ...medicine, dosage: event.target.value })} /><FieldError message={fieldErrors[`medicine-${index}-dosage`]} /></td>
                  <td className="px-3 py-2"><input className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Frequency" value={medicine.frequencyText} onChange={(event) => updateMedicine(index, { ...medicine, frequencyText: event.target.value })} /><FieldError message={fieldErrors[`medicine-${index}-frequencyText`]} /></td>
                  <td className="px-3 py-2"><input className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Duration" value={medicine.duration} onChange={(event) => updateMedicine(index, { ...medicine, duration: event.target.value })} /><FieldError message={fieldErrors[`medicine-${index}-duration`]} /></td>
                  <td className="px-3 py-2"><input className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Instruction" value={medicine.instruction ?? ''} onChange={(event) => updateMedicine(index, { ...medicine, instruction: event.target.value })} /></td>
                  <td className="px-3 py-2"><button className="grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50" onClick={() => removeRow('medicines', index)} type="button"><DeleteIcon /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div id="advice">{renderClinicalSection('Advice', 'advice', masterOptions.advice)}</div>
      <section className="bg-white px-3 py-3 sm:px-4" id="follow-up">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800"><FaCalendarAlt className="text-slate-500" aria-hidden="true" /> Follow-Up</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><input checked={form.followUp.followUpRequired} type="checkbox" onChange={(event) => setForm((current) => ({ ...current, followUp: { ...current.followUp, followUpRequired: event.target.checked } }))} />Follow-up Required</label>
          <label className="text-sm font-medium text-slate-700">After Days<input className="mt-1 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" min="0" type="number" value={form.followUp.followUpAfterDays ?? ''} onChange={(event) => setForm((current) => ({ ...current, followUp: { ...current.followUp, followUpAfterDays: event.target.value ? Number(event.target.value) : undefined } }))} /></label>
          <label className="text-sm font-medium text-slate-700">Follow-up Date<input className="mt-1 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" type="date" value={form.followUp.followUpDate} onChange={(event) => setForm((current) => ({ ...current, followUp: { ...current.followUp, followUpDate: event.target.value } }))} /></label>
          <label className="text-sm font-medium text-slate-700 md:col-span-3">Notes<textarea className="mt-1 min-h-16 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" value={form.followUp.followUpNotes} onChange={(event) => setForm((current) => ({ ...current, followUp: { ...current.followUp, followUpNotes: event.target.value } }))} /></label>
        </div>
      </section>
    </div>
  );

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <button className="font-medium text-teal-700 hover:text-teal-800" onClick={() => navigate('/app/patients')} type="button">Patients</button>
        <span>/</span>
        <button className="font-medium text-teal-700 hover:text-teal-800" onClick={() => navigate(`/app/patients/${patient.id}`)} type="button">{patientName(patient)}</button>
        <span>/</span>
        <span>New Clinical Visit</span>
      </div>

      <div className="bg-white px-4 py-3">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_12rem_17rem_14rem]">
          <div className="flex min-w-0 gap-3">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-slate-100 text-lg font-semibold text-teal-800 sm:h-16 sm:w-16">
              {patient.profilePhoto ? <img alt={patientName(patient)} className="h-full w-full object-cover" src={patient.profilePhoto} /> : patientInitials(patient)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="break-words text-lg font-semibold text-slate-950 sm:text-xl">{patientName(patient)}</h1>
                <span className="rounded-md bg-teal-50 px-2.5 py-1 text-sm font-semibold text-teal-800">{patient.patientNumber}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium text-slate-600">
                <span>{patient.age ?? '-'} Years</span>
                <span className="text-slate-300">|</span>
                <span>{patient.gender}</span>
                <span className="text-slate-300">|</span>
                <span>{patient.mobile}</span>
              </div>
              {activeAllergyText ? (
                <div className="mt-2 inline-flex max-w-full items-center gap-2 rounded-md bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700">
                  <span className="truncate">Allergies: {activeAllergyText}</span>
                </div>
              ) : null}
            </div>
          </div>
          <div className="text-sm">
            <p className="text-xs font-medium text-slate-500">Visit Type</p>
            <select className="mt-2 h-9 w-full rounded-md border border-slate-300 px-3 text-sm" disabled value={visit.visitType}>
              <option value="NEW_CONSULTATION">New Consultation</option>
              <option value="FOLLOW_UP">Follow-Up</option>
            </select>
          </div>
          <div className="text-sm">
            <p className="text-xs font-medium text-slate-500">Visit Date & Time</p>
            <p className="mt-2 inline-flex items-center gap-2 font-semibold text-slate-800"><FaClock className="text-slate-400" aria-hidden="true" /> {new Date(visit.startedAt).toLocaleString()}</p>
          </div>
          <div className="space-y-2 text-sm">
            <p><span className="block text-xs font-medium text-slate-500">Doctor</span><span className="font-semibold text-slate-800">{doctorName}</span></p>
            <p><span className="block text-xs font-medium text-slate-500">Branch</span><span className="font-semibold text-slate-800">{branchName}</span></p>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 border-b border-slate-200">
        {steps.map((item, index) => {
          const active = item.key === step;

          return (
            <button
              className={`flex items-center justify-center gap-2 border-b-2 px-2 py-3 text-sm font-semibold ${active ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500 hover:text-teal-700'}`}
              key={item.key}
              onClick={() => setStep(item.key)}
              type="button"
            >
              <span className={`grid h-7 w-7 place-items-center rounded-full ${active ? 'bg-teal-700 text-white' : 'bg-slate-200 text-slate-600'}`}>{index + 1}</span>
              <span className="hidden sm:inline">{item.short} - {item.label}</span>
              <span className="sm:hidden">{item.short}</span>
            </button>
          );
        })}
      </div>

      <form className="mt-3" onSubmit={(event: FormEvent) => { event.preventDefault(); void saveVisit(false); }}>
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_15.5rem] 2xl:grid-cols-[minmax(0,1fr)_16.5rem]">
          <div>
            {step === 'OBSERVATION' ? renderObservationStep() : null}
            {step === 'EXAMINATION' ? renderExaminationStep() : null}
            {step === 'TREATMENT' ? renderTreatmentStep() : null}
          </div>
          {renderPreviousVisits()}
        </div>

        <div className="sticky bottom-0 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/95 py-3 backdrop-blur">
          <button className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100" onClick={() => navigate(-1)} type="button"><FaArrowLeft aria-hidden="true" /> Cancel</button>
          <div className="flex flex-wrap justify-end gap-2">
            {stepIndex > 0 ? (
              <button className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100" onClick={goToPreviousStep} type="button"><FaArrowLeft aria-hidden="true" /> Previous</button>
            ) : null}
            <button className="inline-flex h-10 items-center gap-2 rounded-md border border-teal-700 px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50" disabled={isCompleted} type="submit"><FaFileMedicalAlt aria-hidden="true" /> Save Draft</button>
            {stepIndex < steps.length - 1 ? (
              <button className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800" onClick={goToNextStep} type="button">Next: {steps[stepIndex + 1]?.label} <FaArrowRight aria-hidden="true" /></button>
            ) : (
              <button className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300" disabled={isCompleted} onClick={() => void saveVisit(true)} type="button"><FaRegCheckSquare aria-hidden="true" /> Complete Visit</button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};

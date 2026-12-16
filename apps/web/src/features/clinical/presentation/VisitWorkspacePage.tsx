import { useRecordBack, useRecordBackHandler } from '@/shared/components/recordNavigation';
import { SearchSelect } from '@/shared/components/SearchSelect';
import { PatientHeader } from './PatientHeader';
import { FiMapPin, FiUser, FiClipboard } from 'react-icons/fi';
import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  FaArrowLeft,
  FaArrowRight,
  FaCalendarAlt,
  FaCamera,
  FaClipboardList,
  FaClock,
  FaDownload,
  FaFileAlt,
  FaFileMedicalAlt,
  FaHistory,
  FaNotesMedical,
  FaPills,
  FaRegCheckSquare,
  FaSearch,
  FaStethoscope,
} from 'react-icons/fa';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { AddIcon, CloseIcon, DeleteIcon, ViewIcon } from '@/shared/components/IconButton';
import { useAuthStore } from '@/features/auth/application/auth.store';
import { FieldError } from '@/shared/components/FieldError';
import { PageLoader } from '@/shared/components/Loader';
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
  type VisitDocument,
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
    chartImageUrl?: string;
    chartDrawing?: string;
    chartSavedAt?: string;
    chartSavedBy?: string;
  };
  complaints: ClinicalItem[];
  diagnoses: ClinicalItem[];
  medicines: MedicineLine[];
  treatments: ClinicalItem[];
  advice: ClinicalItem[];
  allergyIds: string[];
  documents: VisitDocument[];
  followUp: {
    followUpRequired: boolean;
    followUpDate: string;
    followUpAfterDays?: number;
    followUpNotes: string;
  };
};

const emptyItem: ClinicalItem = { customText: '', duration: '', notes: '' };
const emptyMedicine: MedicineLine = {
  medicineName: '',
  strength: '',
  dosage: '',
  frequencyText: '',
  duration: '',
  instruction: '',
};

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
  documents: [],
  followUp: {
    followUpRequired: false,
    followUpDate: '',
    followUpAfterDays: undefined,
    followUpNotes: '',
  },
};

type WorkspaceStep = 'OBSERVATION' | 'EXAMINATION' | 'TREATMENT' | 'DOCUMENTS';
type ClinicalSection = 'complaints' | 'diagnoses' | 'treatments' | 'advice';
type ExaminationMultiKey = 'inspectionFindingIds' | 'dreFindingIds' | 'proctoscopyFindingIds';
type PickerMode = 'ALPHABETICAL' | 'RECENT' | 'FREQUENT' | 'CUSTOM';
type PickerSheet =
  | { type: 'clinical'; section: ClinicalSection; title: string; options: ClinicalSetting[] }
  | { type: 'medicine'; index: number };

const titleForSetting = (setting: ClinicalSetting) =>
  setting.name ?? setting.medicineName ?? setting.advice ?? setting.code ?? '';
const settingKey = (section: 'complaints' | 'diagnoses' | 'treatments' | 'advice') =>
  `${section}-custom`;
const clinicalItemText = (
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
    .join(', ') || '';
const formatVisitDate = (date?: string) =>
  date
    ? new Date(date).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';
const formatVisitDateTime = (date?: string) =>
  date
    ? new Date(date).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: true,
      })
    : '-';
const stringArrayFromUnknown = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);
const stringFromUnknown = (value: unknown) =>
  typeof value === 'string' ? value : value ? String(value) : '';
const pickerModes: Array<{ key: PickerMode; label: string }> = [
  { key: 'ALPHABETICAL', label: 'All' },
  { key: 'RECENT', label: 'Recent' },
  { key: 'FREQUENT', label: 'Common' },
  { key: 'CUSTOM', label: 'Custom' },
];
const filterSettings = (options: ClinicalSetting[], search: string, limit = 8) => {
  const query = search.trim().toLowerCase();

  if (!query) {
    return options.slice(0, Math.min(limit, 4));
  }

  return options
    .filter((option) => titleForSetting(option).toLowerCase().includes(query))
    .slice(0, limit);
};

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read document.'));
    reader.readAsDataURL(file);
  });

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const drawStrokes = (
  context: CanvasRenderingContext2D,
  strokes: Array<Array<{ x: number; y: number }>>,
) => {
  context.strokeStyle = '#dc2626';
  context.lineWidth = 4;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  strokes.forEach((stroke) => {
    const firstPoint = stroke[0];
    if (!firstPoint) return;
    context.beginPath();
    context.moveTo(firstPoint.x, firstPoint.y);
    stroke.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    context.stroke();
  });
};

const steps: Array<{ key: WorkspaceStep; label: string; shortLabel: string }> = [
  { key: 'OBSERVATION', label: 'Observation', shortLabel: 'History' },
  { key: 'EXAMINATION', label: 'Examination', shortLabel: 'Exam' },
  { key: 'TREATMENT', label: 'Treatment', shortLabel: 'Treatment' },
  { key: 'DOCUMENTS', label: 'Documents', shortLabel: 'Files' },
];

export const VisitWorkspacePage = () => {
  const { visitId } = useParams();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<Visit>();
  const [patient, setPatient] = useState<Patient>();
  const [allergies, setAllergies] = useState<PatientAllergy[]>([]);
  const [billingSummary, setBillingSummary] = useState({ total: 0, paid: 0, due: 0, credit: 0 });
  const [previousVisits, setPreviousVisits] = useState<Visit[]>([]);
  const [options, setOptions] = useState<AppointmentOptions>({
    branches: [],
    doctors: [],
    patients: [],
  });
  const [masters, setMasters] = useState<Record<string, ClinicalSetting[]>>({});
  const [form, setForm] = useState<VisitForm>(emptyForm);
  const [params, setParams] = useSearchParams();
  const step =
    steps.find((item) => item.key.toLowerCase() === params.get('step'))?.key ?? 'OBSERVATION';
  const savedForm = useRef<VisitForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [clinicalSearch] = useState<Record<ClinicalSection, string>>({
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
  const [pickerSheet, setPickerSheet] = useState<PickerSheet>();
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerMode, setPickerMode] = useState<PickerMode>('ALPHABETICAL');
  const [previousVisitSearch, setPreviousVisitSearch] = useState('');
  const [chartImageUrl, setChartImageUrl] = useState('/Perianal-Abscess_sematikus-abra.png');
  const [chartStrokes, setChartStrokes] = useState<Array<Array<{ x: number; y: number }>>>([]);
  const [isChartDirty, setChartDirty] = useState(false);
  const [isChartCanvasOpen, setChartCanvasOpen] = useState(false);
  const [isDocumentSaving, setDocumentSaving] = useState(false);
  const [isSaving, setSaving] = useState(false);
  const stepContent = useRef<HTMLFormElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const medicineRowRefs = useRef<Array<HTMLElement | null>>([]);
  const isDrawing = useRef(false);
  const saveInFlight = useRef(false);
  const currentUser = useAuthStore((state) => state.currentUser);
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
      setBillingSummary(
        patientResponse.data.billingSummary ?? { total: 0, paid: 0, due: 0, credit: 0 },
      );
      setAllergies(patientResponse.data.allergies);
      setPreviousVisits(
        previousVisitsResponse.data.visits
          .filter((item) => item.id !== currentVisit.id)
          .sort(
            (a, b) =>
              Date.parse(b.startedAt || b.createdAt) - Date.parse(a.startedAt || a.createdAt),
          ),
      );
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
      const loadedForm: VisitForm = {
        historyNotes: currentVisit.historyNotes ?? '',
        examination: {
          generalNotes: String(currentVisit.examination?.generalNotes ?? ''),
          inspectionNotes: String(currentVisit.examination?.inspectionNotes ?? ''),
          inspectionFindingIds: stringArrayFromUnknown(
            currentVisit.examination?.inspectionFindingIds,
          ),
          drePerformed: Boolean(currentVisit.examination?.drePerformed),
          dreNotes: String(currentVisit.examination?.dreNotes ?? ''),
          dreFindingIds: stringArrayFromUnknown(currentVisit.examination?.dreFindingIds),
          proctoscopyPerformed: Boolean(currentVisit.examination?.proctoscopyPerformed),
          proctoscopyNotes: String(currentVisit.examination?.proctoscopyNotes ?? ''),
          proctoscopyFindingIds: stringArrayFromUnknown(
            currentVisit.examination?.proctoscopyFindingIds,
          ),
          diagnosisLocationId: stringFromUnknown(currentVisit.examination?.diagnosisLocationId),
          diagnosisLocationNotes: String(currentVisit.examination?.diagnosisLocationNotes ?? ''),
          findings: String(currentVisit.examination?.findings ?? ''),
          chartImageUrl: String(currentVisit.examination?.chartImageUrl ?? ''),
          chartDrawing: String(currentVisit.examination?.chartDrawing ?? ''),
          chartSavedAt: String(currentVisit.examination?.chartSavedAt ?? ''),
          chartSavedBy: String(currentVisit.examination?.chartSavedBy ?? ''),
        },
        complaints: currentVisit.complaints?.length ? currentVisit.complaints : [emptyItem],
        diagnoses: currentVisit.diagnoses?.length ? currentVisit.diagnoses : [emptyItem],
        medicines: currentVisit.medicines?.length ? currentVisit.medicines : [emptyMedicine],
        treatments: currentVisit.treatments?.length ? currentVisit.treatments : [emptyItem],
        advice: currentVisit.advice?.length ? currentVisit.advice : [emptyItem],
        allergyIds: currentVisit.allergyIds ?? [],
        documents: currentVisit.documents ?? [],
        followUp: {
          followUpRequired: currentVisit.followUp?.followUpRequired ?? false,
          followUpDate: currentVisit.followUp?.followUpDate?.slice(0, 10) ?? '',
          followUpAfterDays: currentVisit.followUp?.followUpAfterDays,
          followUpNotes: currentVisit.followUp?.followUpNotes ?? '',
        },
      };
      savedForm.current = loadedForm;
      setForm(loadedForm);
      setChartImageUrl(
        String(currentVisit.examination?.chartImageUrl || '/Perianal-Abscess_sematikus-abra.png'),
      );
      try {
        const savedStrokes = JSON.parse(
          String(currentVisit.examination?.chartDrawing ?? '[]'),
        ) as Array<Array<{ x: number; y: number }>>;
        setChartStrokes(Array.isArray(savedStrokes) ? savedStrokes : []);
      } catch {
        setChartStrokes([]);
      }
      setChartDirty(false);
      setMedicineSearch(
        (currentVisit.medicines?.length ? currentVisit.medicines : [emptyMedicine]).map(
          (medicine) => (medicine.medicineId ? '' : medicine.medicineName ? '__CUSTOM__' : ''),
        ),
      );
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load visit.'));
    }
  }, [visitId, showError]);

  useEffect(() => {
    window.scrollTo(0, 0);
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
  const filteredPreviousVisits = useMemo(() => {
    const query = previousVisitSearch.trim().toLowerCase();

    if (!query) {
      return previousVisits;
    }

    return previousVisits.filter((item) =>
      [
        item.visitNumber,
        item.visitType,
        item.createdAt,
        clinicalItemText(item.complaints, masterOptions.complaints),
        clinicalItemText(item.diagnoses, masterOptions.diagnoses),
        clinicalItemText(item.treatments, masterOptions.treatments),
        clinicalItemText(item.advice, masterOptions.advice),
        item.medicines?.map((medicine) => medicine.medicineName).join(' '),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  }, [masterOptions, previousVisitSearch, previousVisits]);

  const payload = (examinationOverride?: VisitForm['examination']): Partial<Visit> => {
    const examination = examinationOverride ?? form.examination;
    const examinationPayload = { ...examination };
    delete examinationPayload.chartSavedAt;
    delete examinationPayload.chartSavedBy;
    const chartDrawing =
      examinationOverride?.chartDrawing ??
      (isChartDirty || form.examination.chartDrawing || chartStrokes.length
        ? JSON.stringify(chartStrokes)
        : undefined);

    return {
      historyNotes: form.historyNotes.trim() || undefined,
      examination: {
        ...examinationPayload,
        inspectionNotes: examination.inspectionNotes.trim() || undefined,
        dreNotes: examination.dreNotes.trim() || undefined,
        proctoscopyNotes: examination.proctoscopyNotes.trim() || undefined,
        diagnosisLocationId: examination.diagnosisLocationId || undefined,
        diagnosisLocationNotes: examination.diagnosisLocationNotes.trim() || undefined,
        generalNotes: examination.generalNotes.trim() || undefined,
        findings: examination.findings.trim() || undefined,
        chartImageUrl: examination.chartImageUrl || chartImageUrl || undefined,
        chartDrawing,
      },
      complaints: form.complaints.filter((item) => item.masterId || item.customText?.trim()),
      diagnoses: form.diagnoses.filter((item) => item.masterId || item.customText?.trim()),
      medicines: form.medicines.filter((item) => item.medicineName.trim()),
      treatments: form.treatments.filter((item) => item.masterId || item.customText?.trim()),
      advice: form.advice.filter((item) => item.masterId || item.customText?.trim()),
      allergyIds: form.allergyIds,
      documents: form.documents,
      followUp: {
        ...form.followUp,
        followUpDate: form.followUp.followUpDate || undefined,
      },
    };
  };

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

  const saveVisit = async (complete = false, showToast = true) => {
    if (!visitId || saveInFlight.current || !validateMedicineRows()) {
      return false;
    }

    saveInFlight.current = true;
    setSaving(true);

    try {
      const response = complete
        ? await visitsApi.complete(visitId, payload())
        : await visitsApi.update(visitId, payload());
      setVisit(response.data.visit);
      savedForm.current = form;
      setChartDirty(false);
      if (showToast) {
        showSuccess(complete ? 'Visit completed successfully' : 'Visit saved successfully');
      }
      return true;
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save visit.'));
      return false;
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  const saveDocuments = async (documents: VisitDocument[]) => {
    if (!visitId) {
      return;
    }

    setDocumentSaving(true);

    try {
      const response = await visitsApi.update(visitId, { documents });
      setVisit(response.data.visit);
      savedForm.current = {
        ...savedForm.current,
        documents: response.data.visit.documents ?? documents,
      };
      setForm((current) => ({ ...current, documents: response.data.visit.documents ?? documents }));
      showSuccess('Visit documents saved');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save visit documents.'));
    } finally {
      setDocumentSaving(false);
    }
  };

  const addDocuments = async (files: FileList | null) => {
    if (!files?.length) {
      return;
    }

    const selectedFiles = Array.from(files);
    const tooLarge = selectedFiles.find((file) => file.size > 2 * 1024 * 1024);

    if (tooLarge) {
      showError('Document must be 2 MB or smaller.');
      return;
    }

    try {
      const addedDocuments = await Promise.all(
        selectedFiles.map(async (file) => ({
          id: `document-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          name: file.name || `Visit document ${form.documents.length + 1}`,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl: await fileToDataUrl(file),
          capturedAt: new Date().toISOString(),
        })),
      );
      const nextDocuments = [...form.documents, ...addedDocuments].slice(-12);

      setForm((current) => ({ ...current, documents: nextDocuments }));
      await saveDocuments(nextDocuments);
    } catch {
      showError('Unable to read selected document.');
    }
  };

  const removeDocument = async (documentId: string) => {
    const nextDocuments = form.documents.filter((document) => document.id !== documentId);
    setForm((current) => ({ ...current, documents: nextDocuments }));
    await saveDocuments(nextDocuments);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawStrokes(context, chartStrokes);
  }, [chartStrokes, isChartCanvasOpen, step, visit?.status]);

  const chartPoint = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / bounds.width) * canvas.width,
      y: ((event.clientY - bounds.top) / bounds.height) * canvas.height,
    };
  };

  const startChartStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawing.current = true;
    setChartDirty(true);
    const point = chartPoint(event);
    setChartStrokes((current) => [...current, [point]]);
  };

  const continueChartStroke = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const point = chartPoint(event);
    setChartStrokes((current) =>
      current.map((stroke, index) => (index === current.length - 1 ? [...stroke, point] : stroke)),
    );
  };

  const finishChartStroke = () => {
    isDrawing.current = false;
  };

  const saveChart = async () => {
    if (!visitId || saveInFlight.current) return;
    const drawing = JSON.stringify(chartStrokes);
    const chartExamination = {
      ...form.examination,
      chartImageUrl,
      chartDrawing: drawing,
      chartSavedAt: new Date().toISOString(),
      chartSavedBy: currentUser
        ? `${currentUser.firstName} ${currentUser.lastName ?? ''}`.trim()
        : '',
    };
    saveInFlight.current = true;
    setSaving(true);
    try {
      const response = await visitsApi.update(visitId, payload(chartExamination));
      setVisit(response.data.visit);
      savedForm.current = { ...form, examination: chartExamination };
      setForm((current) => ({ ...current, examination: chartExamination }));
      setChartDirty(false);
      showSuccess('Chart saved successfully');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to save chart.'));
    } finally {
      saveInFlight.current = false;
      setSaving(false);
    }
  };

  const updateItem = (
    section: 'complaints' | 'diagnoses' | 'treatments' | 'advice',
    index: number,
    item: ClinicalItem,
  ) => {
    setForm((current) => ({
      ...current,
      [section]: current[section].map((currentItem, itemIndex) =>
        itemIndex === index ? item : currentItem,
      ),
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
      medicines: current.medicines.map((currentMedicine, itemIndex) =>
        itemIndex === index ? medicine : currentMedicine,
      ),
    }));
  };

  const selectMedicine = (index: number, medicineId: string) => {
    const master = masterOptions.medicines.find((item) => item.id === medicineId);
    const frequency = masterOptions.frequencies.find(
      (item) => item.id === master?.defaultFrequencyId,
    );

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
    setMedicineSearch((current) =>
      current.map((value, itemIndex) => (itemIndex === index ? '' : value)),
    );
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

  const addMedicineRow = () => {
    const nextIndex = form.medicines.length;
    addRow('medicines');

    window.setTimeout(() => {
      medicineRowRefs.current[nextIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      openMedicinePicker(nextIndex);
    }, 80);
  };

  const removeRow = (
    section: 'complaints' | 'diagnoses' | 'treatments' | 'advice' | 'medicines',
    index: number,
  ) => {
    setForm((current) => ({
      ...current,
      [section]: current[section].filter((_, itemIndex) => itemIndex !== index),
    }));
    if (section === 'medicines') {
      setMedicineSearch((current) => current.filter((_, itemIndex) => itemIndex !== index));
    }
  };

  const rankSettings = (
    section: ClinicalSection,
    settings: ClinicalSetting[],
    search: string,
    mode: PickerMode,
    limit = 8,
  ) => {
    if (mode === 'CUSTOM') {
      return [];
    }

    const query = search.trim().toLowerCase();
    const matching = settings.filter(
      (setting) => !query || titleForSetting(setting).toLowerCase().includes(query),
    );

    if (mode === 'ALPHABETICAL') {
      return matching
        .sort((first, second) => titleForSetting(first).localeCompare(titleForSetting(second)))
        .slice(0, limit);
    }

    const counts = new Map<string, number>();
    const recentIds: string[] = [];

    previousVisits.forEach((previousVisit) => {
      previousVisit[section]?.forEach((item) => {
        if (!item.masterId) {
          return;
        }

        counts.set(item.masterId, (counts.get(item.masterId) ?? 0) + 1);
        if (!recentIds.includes(item.masterId)) {
          recentIds.push(item.masterId);
        }
      });
    });

    const used = matching.filter((setting) => counts.has(setting.id));
    const sorted =
      mode === 'RECENT'
        ? used.sort((first, second) => recentIds.indexOf(first.id) - recentIds.indexOf(second.id))
        : used.sort(
            (first, second) =>
              (counts.get(second.id) ?? 0) - (counts.get(first.id) ?? 0) ||
              titleForSetting(first).localeCompare(titleForSetting(second)),
          );

    return (sorted.length ? sorted : matching).slice(0, limit);
  };

  const rankMedicines = (search: string, mode: PickerMode, limit = 6) => {
    if (mode === 'CUSTOM') {
      return [];
    }

    const query = search.trim().toLowerCase();
    const matching = masterOptions.medicines.filter(
      (medicine) => !query || titleForSetting(medicine).toLowerCase().includes(query),
    );

    if (mode === 'ALPHABETICAL') {
      return matching
        .sort((first, second) => titleForSetting(first).localeCompare(titleForSetting(second)))
        .slice(0, limit);
    }

    const counts = new Map<string, number>();
    const recentIds: string[] = [];

    previousVisits.forEach((previousVisit) => {
      previousVisit.medicines?.forEach((medicine) => {
        if (!medicine.medicineId) {
          return;
        }

        counts.set(medicine.medicineId, (counts.get(medicine.medicineId) ?? 0) + 1);
        if (!recentIds.includes(medicine.medicineId)) {
          recentIds.push(medicine.medicineId);
        }
      });
    });

    const used = matching.filter((medicine) => counts.has(medicine.id));
    const sorted =
      mode === 'RECENT'
        ? used.sort((first, second) => recentIds.indexOf(first.id) - recentIds.indexOf(second.id))
        : used.sort(
            (first, second) =>
              (counts.get(second.id) ?? 0) - (counts.get(first.id) ?? 0) ||
              titleForSetting(first).localeCompare(titleForSetting(second)),
          );

    return (sorted.length ? sorted : matching).slice(0, limit);
  };

  const renderPickerModeTabs = (activeMode: PickerMode, onChange: (mode: PickerMode) => void) => (
    <div className="grid grid-cols-4 gap-1 rounded-md bg-slate-100 p-1">
      {pickerModes.map((mode) => (
        <button
          className={`h-8 rounded px-2 text-xs font-semibold ${activeMode === mode.key ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600 hover:bg-white/70'}`}
          key={mode.key}
          onClick={() => onChange(mode.key)}
          type="button"
        >
          {mode.label}
        </button>
      ))}
    </div>
  );

  const openClinicalPicker = (
    section: ClinicalSection,
    title: string,
    sectionOptions: ClinicalSetting[],
  ) => {
    setPickerSheet({ type: 'clinical', section, title, options: sectionOptions });
    setPickerSearch(clinicalSearch[section]);
    setPickerMode('ALPHABETICAL');
  };

  const openMedicinePicker = (index: number) => {
    setPickerSheet({ type: 'medicine', index });
    setPickerSearch(medicineSearch[index] === '__CUSTOM__' ? '' : (medicineSearch[index] ?? ''));
    setPickerMode('ALPHABETICAL');
  };

  const toggleExaminationFinding = (field: ExaminationMultiKey, settingId: string) => {
    setForm((current) => {
      const selected = current.examination[field];

      return {
        ...current,
        examination: {
          ...current.examination,
          [field]: selected.includes(settingId)
            ? selected.filter((id) => id !== settingId)
            : [...selected, settingId],
        },
      };
    });
  };

  const renderFindingSearch = (
    field: ExaminationMultiKey,
    options: ClinicalSetting[],
    label: string,
  ) => {
    const selectedIds = form.examination[field];
    const search = examinationSearch[field];
    const results = filterSettings(options, search, 7).filter(
      (option) => !selectedIds.includes(option.id),
    );

    return (
      <div>
        <input
          className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          onChange={(event) =>
            setExaminationSearch((current) => ({ ...current, [field]: event.target.value }))
          }
          placeholder={'Search ' + label + ' findings'}
          type="search"
          value={search}
        />
        {results.length ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {results.map((option) => (
              <button
                className="h-8 rounded-md bg-slate-50 px-3 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-brand-50 hover:text-brand-800"
                key={option.id}
                onClick={() => toggleExaminationFinding(field, option.id)}
                type="button"
              >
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
                <button
                  aria-label={`Remove ${option ? titleForSetting(option) : 'selected finding'}`}
                  className="inline-flex h-8 items-center gap-2 rounded-md bg-brand-50 px-3 text-sm font-semibold text-brand-800"
                  key={id}
                  onClick={() => toggleExaminationFinding(field, id)}
                  title="Remove finding"
                  type="button"
                >
                  {option ? titleForSetting(option) : 'Selected master'}
                  <CloseIcon />
                </button>
              );
            })}
          </div>
        ) : null}
        {!options.length ? (
          <p className="mt-2 text-sm text-amber-700">
            No options available. Add entries in Clinical Settings.
          </p>
        ) : null}
      </div>
    );
  };

  const renderClinicalSection = (
    title: string,
    section: ClinicalSection,
    options: ClinicalSetting[],
  ) => {
    const selectedMasterItems = form[section].filter((item) => item.masterId);

    return (
      <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-800">{title}</h2>
          <button
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-100 px-3 text-sm font-semibold text-brand-800 hover:bg-brand-200"
            onClick={() => openClinicalPicker(section, title, options)}
            type="button"
          >
            <AddIcon /> Add
          </button>
        </div>
        <div className="mt-3 border-t border-slate-100 pt-3">
          <button
            className="flex h-10 w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 text-left text-sm font-medium text-slate-500 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-800"
            onClick={() => openClinicalPicker(section, title, options)}
            type="button"
          >
            <FaSearch aria-hidden="true" /> Search and add {title.toLowerCase()}
          </button>
          {!options.length ? (
            <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No saved options for {title.toLowerCase()}. You can enter custom text.
            </div>
          ) : null}
          {selectedMasterItems.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {selectedMasterItems.map((item) => {
                const master = options.find((option) => option.id === item.masterId);

                return (
                  <button
                    aria-label={`Remove ${master ? titleForSetting(master) : 'selected item'}`}
                    className="inline-flex h-8 items-center gap-2 rounded-md bg-brand-50 px-3 text-sm font-semibold text-brand-800"
                    key={item.masterId}
                    onClick={() => toggleMasterItem(section, item.masterId!, false)}
                    title="Remove item"
                    type="button"
                  >
                    {master ? titleForSetting(master) : 'Selected master'}
                    <CloseIcon />
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="mt-3 space-y-2">
            {form[section].map((item, index) =>
              item.masterId ? null : (
                <div
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-slate-50 p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                  key={`${settingKey(section)}-${index}`}
                >
                  <input
                    className="h-9 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm"
                    placeholder={`Custom ${title.toLowerCase()}`}
                    value={item.customText ?? ''}
                    onChange={(event) =>
                      updateItem(section, index, { ...item, customText: event.target.value })
                    }
                  />
                  <button
                    className="grid h-9 w-9 place-items-center rounded-md text-rose-700 hover:bg-rose-50 md:order-3"
                    aria-label={`Remove ${title}`}
                    onClick={() => removeRow(section, index)}
                    type="button"
                  >
                    <DeleteIcon />
                  </button>
                  <input
                    className="col-span-2 h-9 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm md:col-span-1 md:order-2"
                    placeholder="Duration / notes"
                    value={item.notes ?? item.duration ?? ''}
                    onChange={(event) =>
                      updateItem(section, index, { ...item, notes: event.target.value })
                    }
                  />
                </div>
              ),
            )}
          </div>
        </div>
      </section>
    );
  };

  const back = useRecordBack(visit ? '/app/patients/' + visit.patientId : '/app/patients');
  const canLeave = () => {
    if (isSaving || isDocumentSaving) return false;
    return (
      visit?.status !== 'IN_PROGRESS' ||
      (!isChartDirty && JSON.stringify(form) === JSON.stringify(savedForm.current)) ||
      window.confirm('Leave this visit and discard unsaved changes?')
    );
  };
  const closeVisit = () => {
    if (pickerSheet) setPickerSheet(undefined);
    else if (isChartCanvasOpen) setChartCanvasOpen(false);
    else if (canLeave()) back();
  };
  useRecordBackHandler(closeVisit);
  if (!visit || !patient) {
    return <PageLoader label="Loading visit" />;
  }

  const isCompleted = visit.status === 'COMPLETED';
  const locked = visit.status !== 'IN_PROGRESS';
  const isDocumentsStep = step === 'DOCUMENTS';
  const canCompleteVisit = step === 'TREATMENT';
  const stepIndex = steps.findIndex((item) => item.key === step);
  const activeAllergies = allergies.filter((item) => item.isActive);
  const activeAllergyText = activeAllergies
    .map((allergy) => allergy.customName ?? allergy.allergyMasterId)
    .filter(Boolean)
    .join(', ');

  const saveAndSetStep = async (targetStep: WorkspaceStep) => {
    if (targetStep === step) return;
    if (isSaving || isDocumentSaving || (!locked && !(await saveVisit(false, false)))) return;
    const next = new URLSearchParams(params);
    if (targetStep === 'OBSERVATION') next.delete('step');
    else next.set('step', targetStep.toLowerCase());
    setParams(next, { replace: true });
    const content = stepContent.current;
    if (content && content.getBoundingClientRect().top < 120)
      content.scrollIntoView({ block: 'start' });
  };

  const goToNextStep = async () => {
    const nextStep = steps[stepIndex + 1];
    if (nextStep) {
      await saveAndSetStep(nextStep.key);
    }
  };

  const goToPreviousStep = async () => {
    const previousStep = steps[stepIndex - 1];
    if (previousStep) {
      await saveAndSetStep(previousStep.key);
    }
  };

  const renderPreviousVisits = () => (
    <aside className="min-w-0 h-fit rounded-2xl border border-slate-200 bg-white px-3 py-3 shadow-sm xl:sticky xl:top-36 xl:max-h-[calc(100dvh-15rem)] xl:overflow-y-auto">
      <div className="xl:sticky xl:top-0 xl:z-10 -mx-3 -mt-3 flex items-center justify-between gap-2 border-b border-slate-100 bg-white px-3 pb-2 pt-3">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FaHistory className="text-brand-700" aria-hidden="true" /> Other visits
        </h2>
        <button
          className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-xs font-semibold text-brand-700 hover:bg-brand-50"
          onClick={() => {
            if (canLeave()) navigate(`/app/patients/${patient.id}`);
          }}
          type="button"
        >
          <ViewIcon /> View all
        </button>
      </div>
      <label className="relative mt-3 block">
        <FaSearch
          className="pointer-events-none absolute left-3 top-4 h-3.5 w-3.5 text-slate-400"
          aria-hidden="true"
        />
        <input
          aria-label="Search other visits"
          className="h-11 w-full rounded-xl border border-slate-200 pl-8 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          onChange={(event) => setPreviousVisitSearch(event.target.value)}
          placeholder="Search visits"
          type="search"
          value={previousVisitSearch}
        />
      </label>
      <div className="mt-2 divide-y divide-slate-100">
        {filteredPreviousVisits.map((item) => {
          const diagnosisText = clinicalItemText(item.diagnoses, masterOptions.diagnoses);
          const complaintText = clinicalItemText(item.complaints, masterOptions.complaints);
          const treatmentText =
            item.medicines
              ?.map((medicine) => medicine.medicineName)
              .filter(Boolean)
              .join(', ') || clinicalItemText(item.treatments, masterOptions.treatments);

          return (
            <button
              className="w-full rounded-lg p-3 text-left text-sm wrap-anywhere hover:bg-brand-50"
              key={item.id}
              title={'View visit ' + item.visitNumber}
              onClick={() => {
                if (canLeave()) navigate(`/app/visits/${item.id}`);
              }}
              type="button"
            >
              <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-brand-800">
                <span>{formatVisitDate(item.createdAt)}</span>
                <span>{item.visitNumber || item.visitType.replace('_', ' ')}</span>
              </span>
              <span className="mt-1 block text-xs font-medium text-slate-500">
                {item.status === 'COMPLETED'
                  ? 'Completed'
                  : item.status === 'CANCELLED'
                    ? 'Cancelled'
                    : 'In progress'}
              </span>
              {diagnosisText ? (
                <span className="mt-1 block break-words font-semibold text-slate-900">
                  {diagnosisText}
                </span>
              ) : null}
              {complaintText ? (
                <span className="mt-0.5 block break-words text-[11px] text-slate-500">
                  {complaintText}
                </span>
              ) : null}
              <span className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="min-w-0 break-words">{treatmentText}</span>
                <span className="shrink-0 text-slate-600">
                  <ViewIcon />
                </span>
              </span>
            </button>
          );
        })}
        {!previousVisits.length ? (
          <p className="py-3 text-sm text-slate-500">No previous visits found.</p>
        ) : null}
        {previousVisits.length && !filteredPreviousVisits.length ? (
          <p className="py-3 text-sm text-slate-500">No matching visits found.</p>
        ) : null}
      </div>
    </aside>
  );

  const renderRecordedStep = () => {
    const exam = form.examination;
    const follow = form.followUp;
    const list = (items: ClinicalItem[] | undefined, settings: ClinicalSetting[]) =>
      items
        ?.map((item) =>
          [
            clinicalItemText([item], settings),
            item.isPrimary ? 'Primary' : '',
            item.duration,
            item.notes,
          ]
            .filter(Boolean)
            .join(' · '),
        )
        .filter(Boolean)
        .join('\n');
    const findings = (ids: string[], settings: ClinicalSetting[]) =>
      ids
        .map(
          (id) =>
            settings.find((option) => option.id === id)?.name ||
            settings.find((option) => option.id === id)?.code ||
            'Recorded finding',
        )
        .join(', ');
    const rows: [string, string | undefined][] = [];
    if (step === 'OBSERVATION') {
      rows.push(
        ['Reason for visit', visit.reasonForVisit],
        ['Complaints', list(visit.complaints, masterOptions.complaints)],
        ['History', visit.historyNotes],
        [
          'Allergies at visit',
          allergies
            .filter((item) => visit.allergyIds?.includes(item.id))
            .map((item) => item.customName || item.allergyMasterId)
            .join(', '),
        ],
      );
    } else if (step === 'EXAMINATION') {
      rows.push(
        ['Diagnosis', list(visit.diagnoses, masterOptions.diagnoses)],
        [
          'Inspection',
          [findings(exam.inspectionFindingIds, masterOptions.inspection), exam.inspectionNotes]
            .filter(Boolean)
            .join('\n'),
        ],
        [
          'DRE',
          [
            exam.drePerformed ? 'Performed' : '',
            findings(exam.dreFindingIds, masterOptions.dre),
            exam.dreNotes,
          ]
            .filter(Boolean)
            .join('\n'),
        ],
        [
          'Proctoscopy',
          [
            exam.proctoscopyPerformed ? 'Performed' : '',
            findings(exam.proctoscopyFindingIds, masterOptions.proctoscopy),
            exam.proctoscopyNotes,
          ]
            .filter(Boolean)
            .join('\n'),
        ],
        [
          'Location',
          [
            exam.diagnosisLocationId &&
              findings([exam.diagnosisLocationId], masterOptions.locations),
            exam.diagnosisLocationNotes,
          ]
            .filter(Boolean)
            .join('\n'),
        ],
        ['Notes', exam.generalNotes],
        ['Findings', exam.findings],
      );
    } else {
      rows.push(
        ['Treatment', list(visit.treatments, masterOptions.treatments)],
        [
          'Medicines',
          visit.medicines
            ?.map((item) =>
              [
                item.medicineName,
                item.strength,
                item.dosage,
                item.frequencyText,
                item.duration,
                item.instruction,
              ]
                .filter(Boolean)
                .join(' · '),
            )
            .join('\n'),
        ],
        ['Advice', list(visit.advice, masterOptions.advice)],
        [
          'Follow-up',
          [
            follow.followUpRequired ? 'Required' : '',
            follow.followUpDate && formatVisitDate(follow.followUpDate),
            follow.followUpAfterDays != null ? 'After ' + follow.followUpAfterDays + ' days' : '',
            follow.followUpNotes,
          ]
            .filter(Boolean)
            .join('\n'),
        ],
      );
    }
    const recorded = rows.filter(([, value]) => value);
    const hasChart = step === 'EXAMINATION' && Boolean(chartStrokes.length || exam.chartSavedAt);
    return (
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <h2 className="bg-brand-50/70 px-4 py-4 text-base font-bold text-brand-900 sm:px-5">
          {steps[stepIndex]?.label}
        </h2>
        <dl className="divide-y divide-slate-100 px-4 text-sm sm:px-5">
          {recorded.map(([label, value]) => (
            <div
              key={label}
              className="grid gap-1 py-4 sm:grid-cols-[minmax(8rem,25%)_1fr] sm:gap-4"
            >
              <dt className="font-medium text-slate-500">{label}</dt>
              <dd className="leading-6 whitespace-pre-wrap wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        {!recorded.length && !hasChart && (
          <p className="p-6 text-center text-sm text-slate-500">
            No details recorded for this step.
          </p>
        )}
        {hasChart && (
          <div className="p-4">
            <h3 className="font-semibold">Saved chart</h3>
            <img
              alt="Examination reference"
              className="mx-auto max-h-72 object-contain"
              src={chartImageUrl}
            />
            <canvas
              className="h-auto w-full rounded-lg border border-slate-200"
              aria-label="Saved examination drawing"
              ref={canvasRef}
              width="900"
              height="460"
            />
            {exam.chartSavedAt && (
              <p className="mt-2 text-xs text-slate-500">
                {formatVisitDateTime(exam.chartSavedAt)}
              </p>
            )}
          </div>
        )}
      </section>
    );
  };

  const renderObservationStep = () => (
    <div className="space-y-3">
      <div id="observations">
        {renderClinicalSection('Complaints', 'complaints', masterOptions.complaints)}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
          <FaClipboardList className="text-brand-700" aria-hidden="true" /> History
        </h2>
        <textarea
          className="mt-3 min-h-20 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          placeholder="Past history, current illness, previous surgery, or relevant medical notes"
          value={form.historyNotes}
          onChange={(event) =>
            setForm((current) => ({ ...current, historyNotes: event.target.value }))
          }
        />
      </section>
      <section className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-3 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-rose-800">
            Allergies <span className="font-normal text-rose-700">(Patient record)</span>
          </h2>
          <span className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-rose-600">
            {activeAllergies.length} recorded
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {activeAllergies.length ? (
            activeAllergies.map((allergy) => (
              <label
                className="inline-flex items-center gap-2 rounded-md bg-white px-3 py-2 text-sm text-rose-700"
                key={allergy.id}
              >
                <input
                  checked={form.allergyIds.includes(allergy.id)}
                  type="checkbox"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      allergyIds: event.target.checked
                        ? [...current.allergyIds, allergy.id]
                        : current.allergyIds.filter((id) => id !== allergy.id),
                    }))
                  }
                />
                {allergy.customName ?? allergy.allergyMasterId} ({allergy.type})
              </label>
            ))
          ) : (
            <p className="text-sm text-rose-700">No active allergies recorded.</p>
          )}
        </div>
      </section>
    </div>
  );

  const renderExaminationStep = () => (
    <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_19rem]">
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:px-5">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-700">
            <FaStethoscope aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Clinical Examination</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Record findings by examination method, then add the overall clinical impression.
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-brand-800">
              01 · Inspection
            </p>
            <p className="mb-3 text-xs text-slate-500">Visible findings and external appearance</p>
            {renderFindingSearch('inspectionFindingIds', masterOptions.inspection, 'Inspection')}
            <input
              className="mt-3 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              placeholder="Add inspection notes"
              value={form.examination.inspectionNotes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  examination: { ...current.examination, inspectionNotes: event.target.value },
                }))
              }
            />
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-800">02 · DRE</p>
                <p className="mt-0.5 text-xs text-slate-500">Digital rectal examination findings</p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                <input
                  checked={form.examination.drePerformed}
                  type="checkbox"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      examination: { ...current.examination, drePerformed: event.target.checked },
                    }))
                  }
                />
                Performed
              </label>
            </div>
            {renderFindingSearch('dreFindingIds', masterOptions.dre, 'DRE')}
            <input
              className="mt-3 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              placeholder="Add DRE notes"
              value={form.examination.dreNotes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  examination: { ...current.examination, dreNotes: event.target.value },
                }))
              }
            />
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-800">
                  03 · Proctoscopy
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Procedure findings and diagnosis location
                </p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                <input
                  checked={form.examination.proctoscopyPerformed}
                  type="checkbox"
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      examination: {
                        ...current.examination,
                        proctoscopyPerformed: event.target.checked,
                      },
                    }))
                  }
                />
                Performed
              </label>
            </div>
            {renderFindingSearch('proctoscopyFindingIds', masterOptions.proctoscopy, 'Proctoscopy')}
            <div className="mt-3 grid gap-2">
              <SearchSelect
                label="Location"
                value={form.examination.diagnosisLocationId}
                onChange={(nextValue) =>
                  setForm((current) => ({
                    ...current,
                    examination: {
                      ...current.examination,
                      diagnosisLocationId: nextValue,
                    },
                  }))
                }
                options={[
                  { value: '', label: 'Select location' },
                  ...masterOptions.locations.map((location) => ({
                    value: location.id,
                    label: titleForSetting(location),
                  })),
                ]}
                className="w-full rounded-md border border-slate-300 bg-white px-3"
              />
              <input
                className="h-11 min-w-0 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                placeholder="Location notes (if any)..."
                value={form.examination.diagnosisLocationNotes}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    examination: {
                      ...current.examination,
                      diagnosisLocationNotes: event.target.value,
                    },
                  }))
                }
              />
            </div>
            <input
              className="mt-3 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
              placeholder="Additional proctoscopy notes (if any)..."
              value={form.examination.proctoscopyNotes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  examination: { ...current.examination, proctoscopyNotes: event.target.value },
                }))
              }
            />
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-800">
              04 · Clinical impression
            </p>
            <p className="mb-3 mt-0.5 text-xs text-slate-500">
              Overall notes and final examination findings
            </p>
            <textarea
              className="min-h-20 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              placeholder="Additional examination findings (if any)..."
              value={form.examination.generalNotes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  examination: { ...current.examination, generalNotes: event.target.value },
                }))
              }
            />
            <textarea
              className="mt-3 min-h-20 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              placeholder="Final examination findings"
              value={form.examination.findings}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  examination: { ...current.examination, findings: event.target.value },
                }))
              }
            />
          </div>
        </div>
      </section>
      <div className="space-y-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
                <FaNotesMedical className="text-brand-700" aria-hidden="true" /> Clinical Charting
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Explain the examination visually, then save the annotated chart with this visit.
              </p>
            </div>
            <button
              className="inline-flex h-9 items-center gap-2 rounded-md border border-brand-700 px-3 text-sm font-semibold text-brand-800 hover:bg-brand-50"
              onClick={() => setChartCanvasOpen(true)}
              type="button"
            >
              Open Canvas
            </button>
          </div>
          <div className="mt-3 overflow-hidden rounded-md border border-slate-200 bg-slate-50">
            <img
              alt="Perianal abscess examination teaching diagram"
              className="block h-auto max-h-[26rem] w-full object-contain"
              src={chartImageUrl}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Open the canvas when you want to mark or explain a finding.
            </p>
          </div>
          {form.examination.chartSavedAt ? (
            <p className="mt-2 text-xs text-slate-500">
              Last saved {formatVisitDateTime(form.examination.chartSavedAt)} by{' '}
              {form.examination.chartSavedBy || 'clinic user'}
            </p>
          ) : null}
        </section>
        <div id="diagnosis">
          {renderClinicalSection('Diagnosis', 'diagnoses', masterOptions.diagnoses)}
        </div>
        {isChartCanvasOpen ? (
          <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-3 sm:p-6">
            <section className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-white">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Clinical Chart Canvas</h2>
                  <p className="text-xs text-slate-500">
                    Draw over the examination image to explain the finding.
                  </p>
                </div>
                <button
                  aria-label="Close chart canvas"
                  className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                  onClick={() => setChartCanvasOpen(false)}
                  type="button"
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="min-h-0 overflow-auto bg-slate-100 p-3 sm:p-5">
                <div className="mx-auto max-w-4xl overflow-hidden rounded-md border border-slate-200 bg-white">
                  <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Reference image
                  </div>
                  <img
                    alt="Perianal abscess examination teaching diagram"
                    className="mx-auto block max-h-[42vh] w-full object-contain"
                    src={chartImageUrl}
                  />
                  <div className="border-y border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    White drawing area
                  </div>
                  <canvas
                    className="mx-auto block h-auto min-h-[18rem] w-full touch-none cursor-crosshair bg-white"
                    height="460"
                    onPointerDown={startChartStroke}
                    onPointerLeave={finishChartStroke}
                    onPointerMove={continueChartStroke}
                    onPointerUp={finishChartStroke}
                    ref={canvasRef}
                    width="900"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3">
                <p className="text-xs text-slate-500">
                  Marks are saved with this visit, date/time, and doctor.
                </p>
                <div className="flex gap-2">
                  <button
                    className="h-9 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    onClick={() => {
                      setChartDirty(true);
                      setChartStrokes([]);
                    }}
                    type="button"
                  >
                    Clear Marks
                  </button>
                  <button
                    className="h-9 rounded-md bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:bg-slate-300"
                    disabled={isSaving || isCompleted}
                    onClick={() => void saveChart()}
                    type="button"
                  >
                    {isSaving ? 'Saving...' : 'Save Chart'}
                  </button>
                </div>
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );

  const renderTreatmentStep = () => (
    <div className="min-w-0 space-y-3">
      <div id="treatment">
        {renderClinicalSection('Treatment', 'treatments', masterOptions.treatments)}
      </div>
      <section
        className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:px-5"
        id="prescription"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
              <FaPills className="text-slate-500" aria-hidden="true" /> Prescription
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Choose a saved medicine or select the custom option from the medicine list.
            </p>
          </div>
          <button
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-100 px-3 text-sm font-semibold text-brand-800 hover:bg-brand-200"
            onClick={addMedicineRow}
            type="button"
          >
            <AddIcon /> Add Medicine
          </button>
        </div>
        <div className="mt-3 space-y-3">
          {form.medicines.map((medicine, index) => (
            <section
              className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3"
              key={index}
              ref={(element) => {
                medicineRowRefs.current[index] = element;
              }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800">Medicine {index + 1}</h3>
                <button
                  aria-label={`Remove medicine ${index + 1}`}
                  className="grid size-11 place-items-center rounded-md text-rose-700 hover:bg-rose-50"
                  onClick={() => removeRow('medicines', index)}
                  title="Remove medicine"
                  type="button"
                >
                  <DeleteIcon />
                </button>
              </div>
              <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-4">
                <div className="min-w-0 text-sm font-medium text-slate-700 col-span-full md:col-span-2">
                  <span>Medicine</span>
                  <div className="mt-1">
                    <button
                      className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-left text-sm hover:border-brand-300 hover:bg-brand-50"
                      onClick={() => openMedicinePicker(index)}
                      type="button"
                    >
                      <span
                        className={
                          medicine.medicineName ? 'font-semibold text-slate-800' : 'text-slate-400'
                        }
                      >
                        {medicine.medicineName || 'Choose medicine'}
                      </span>
                      <FaSearch className="shrink-0 text-slate-400" aria-hidden="true" />
                    </button>
                    {medicine.medicineId ? null : medicine.medicineName ||
                      medicineSearch[index] === '__CUSTOM__' ? (
                      <input
                        autoFocus={!medicine.medicineName}
                        className="mt-1 h-9 w-full rounded-md border border-brand-300 px-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                        onChange={(event) =>
                          updateMedicine(index, {
                            ...medicine,
                            medicineId: undefined,
                            medicineName: event.target.value,
                          })
                        }
                        placeholder="Enter medicine name"
                        value={medicine.medicineName}
                      />
                    ) : null}
                  </div>
                </div>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Strength
                  <input
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                    placeholder="Value and unit"
                    value={medicine.strength ?? ''}
                    onChange={(event) =>
                      updateMedicine(index, { ...medicine, strength: event.target.value })
                    }
                  />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Dosage
                  <input
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                    placeholder="Dose and unit"
                    value={medicine.dosage}
                    onChange={(event) =>
                      updateMedicine(index, { ...medicine, dosage: event.target.value })
                    }
                  />
                  <FieldError message={fieldErrors[`medicine-${index}-dosage`]} />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Frequency
                  <input
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                    placeholder="How often"
                    value={medicine.frequencyText}
                    onChange={(event) =>
                      updateMedicine(index, { ...medicine, frequencyText: event.target.value })
                    }
                  />
                  <FieldError message={fieldErrors[`medicine-${index}-frequencyText`]} />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700">
                  Duration
                  <input
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                    placeholder="Time and unit"
                    value={medicine.duration}
                    onChange={(event) =>
                      updateMedicine(index, { ...medicine, duration: event.target.value })
                    }
                  />
                  <FieldError message={fieldErrors[`medicine-${index}-duration`]} />
                </label>
                <label className="min-w-0 text-sm font-medium text-slate-700 col-span-2">
                  Instruction
                  <input
                    className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm"
                    placeholder="How to take it"
                    value={medicine.instruction ?? ''}
                    onChange={(event) =>
                      updateMedicine(index, { ...medicine, instruction: event.target.value })
                    }
                  />
                </label>
              </div>
            </section>
          ))}
        </div>
        <div className="mt-3 rounded-md border border-dashed border-brand-200 bg-brand-50/70 p-2">
          <button
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-white text-sm font-semibold text-brand-800 ring-1 ring-brand-200 hover:bg-brand-50"
            onClick={addMedicineRow}
            type="button"
          >
            <AddIcon /> Add Another Medicine
          </button>
        </div>
      </section>
      <div id="advice">{renderClinicalSection('Advice', 'advice', masterOptions.advice)}</div>
      <section
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
        id="follow-up"
      >
        <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
          <FaCalendarAlt className="text-slate-500" aria-hidden="true" /> Follow-Up
        </h2>
        <div className="mt-3 grid gap-3 min-[390px]:grid-cols-2 md:grid-cols-3">
          <label className="col-span-full md:col-span-1 min-h-11 inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              checked={form.followUp.followUpRequired}
              type="checkbox"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  followUp: { ...current.followUp, followUpRequired: event.target.checked },
                }))
              }
            />
            Follow-up Required
          </label>
          <label className="text-sm font-medium text-slate-700">
            After Days
            <input
              className="mt-1 h-9 w-full rounded-md border border-slate-300 px-3 text-sm"
              min="0"
              type="number"
              placeholder="Number of days"
              value={form.followUp.followUpAfterDays ?? ''}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  followUp: {
                    ...current.followUp,
                    followUpAfterDays: event.target.value ? Number(event.target.value) : undefined,
                  },
                }))
              }
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Follow-up Date
            <input
              className="mt-1 h-9 w-full rounded-md border border-slate-300 px-3 text-sm"
              type="date"
              value={form.followUp.followUpDate}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  followUp: { ...current.followUp, followUpDate: event.target.value },
                }))
              }
            />
          </label>
          <label className="text-sm font-medium text-slate-700 col-span-full">
            Notes
            <textarea
              className="mt-1 min-h-16 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="What should be reviewed at follow-up?"
              value={form.followUp.followUpNotes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  followUp: { ...current.followUp, followUpNotes: event.target.value },
                }))
              }
            />
          </label>
        </div>
      </section>
    </div>
  );

  const renderDocumentsStep = () => (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="inline-flex items-center gap-2 text-base font-semibold text-slate-800">
            <FaFileAlt className="text-slate-500" aria-hidden="true" /> Visit Documents
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Save reports, photos, consent forms, or direct camera captures with this visit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label
            aria-disabled={isDocumentSaving || visit.status === 'CANCELLED'}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-semibold ${
              isDocumentSaving
                ? 'pointer-events-none border-slate-300 text-slate-400'
                : 'border-brand-700 text-brand-800 hover:bg-brand-50'
            }`}
          >
            <input
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={isDocumentSaving || visit.status === 'CANCELLED'}
              type="file"
              onChange={(event) => {
                void addDocuments(event.target.files);
                event.target.value = '';
              }}
            />
            <FaCamera aria-hidden="true" /> Camera
          </label>
          <label
            aria-disabled={isDocumentSaving || visit.status === 'CANCELLED'}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-semibold ${
              isDocumentSaving
                ? 'pointer-events-none bg-slate-300 text-white'
                : 'bg-brand-700 text-white hover:bg-brand-800'
            }`}
          >
            <input
              accept="image/*,.pdf"
              className="sr-only"
              disabled={isDocumentSaving || visit.status === 'CANCELLED'}
              multiple
              type="file"
              onChange={(event) => {
                void addDocuments(event.target.files);
                event.target.value = '';
              }}
            />
            <AddIcon /> Upload
          </label>
        </div>
      </div>
      {isDocumentSaving ? (
        <p className="mt-3 text-sm font-semibold text-brand-700">Saving document...</p>
      ) : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {form.documents.map((document) => (
          <article
            className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3"
            key={document.id}
          >
            {document.mimeType.startsWith('image/') ? (
              <img
                alt={document.name}
                className="mb-3 h-32 w-full rounded-md border border-slate-200 bg-white object-cover"
                src={document.dataUrl}
              />
            ) : (
              <div className="mb-3 grid h-32 place-items-center rounded-md border border-slate-200 bg-white text-slate-400">
                <FaFileAlt className="h-10 w-10" aria-hidden="true" />
              </div>
            )}
            <p className="truncate text-sm font-semibold text-slate-900">{document.name}</p>
            <p className="mt-1 text-xs text-slate-500">
              {formatFileSize(document.size)} · {formatVisitDateTime(document.capturedAt)}
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <a
                className="inline-flex h-8 items-center gap-2 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                download={document.name}
                href={document.dataUrl}
              >
                <FaDownload aria-hidden="true" /> Open
              </a>
              <button
                className="h-8 rounded-md px-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:text-slate-400"
                disabled={isDocumentSaving || visit.status === 'CANCELLED'}
                onClick={() => void removeDocument(document.id)}
                type="button"
              >
                Remove
              </button>
            </div>
          </article>
        ))}
        {!form.documents.length ? (
          <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center sm:col-span-2 xl:col-span-3">
            <p className="font-semibold text-slate-800">No visit documents yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Use Camera for direct capture or Upload to attach an existing file.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );

  const renderPickerSheet = () => {
    if (!pickerSheet) {
      return null;
    }

    const isClinicalPicker = pickerSheet.type === 'clinical';
    const title = isClinicalPicker ? pickerSheet.title : 'Medicine';
    const results = isClinicalPicker
      ? rankSettings(pickerSheet.section, pickerSheet.options, pickerSearch, pickerMode, 40)
      : rankMedicines(pickerSearch, pickerMode, 40);
    const selectedClinicalIds = isClinicalPicker
      ? form[pickerSheet.section].filter((item) => item.masterId).map((item) => item.masterId)
      : [];

    const closePicker = () => {
      setPickerSheet(undefined);
      setPickerSearch('');
      setPickerMode('ALPHABETICAL');
    };

    const addCustom = () => {
      if (isClinicalPicker) {
        addRow(pickerSheet.section);
      } else {
        setMedicineSearch((current) =>
          current.map((value, itemIndex) =>
            itemIndex === pickerSheet.index ? '__CUSTOM__' : value,
          ),
        );
        updateMedicine(pickerSheet.index, {
          ...(form.medicines[pickerSheet.index] ?? emptyMedicine),
          medicineId: undefined,
        });
      }

      closePicker();
    };

    return (
      <div
        className="fixed inset-0 z-50 flex items-end bg-slate-950/40 px-0 sm:px-4"
        role="dialog"
        aria-modal="true"
      >
        <section className="max-h-[82vh] w-full overflow-hidden rounded-t-xl bg-white shadow-2xl sm:mx-auto sm:max-w-3xl sm:rounded-t-xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <h2 className="truncate text-base font-semibold text-slate-900">Add {title}</h2>
            </div>
            <button
              aria-label="Close picker"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
              onClick={closePicker}
              type="button"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="space-y-3 border-b border-slate-100 px-4 py-3">
            {renderPickerModeTabs(pickerMode, (nextMode) => {
              setPickerMode(nextMode);
              if (nextMode === 'CUSTOM') {
                addCustom();
              }
            })}
            <label className="relative block">
              <FaSearch
                className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400"
                aria-hidden="true"
              />
              <input
                autoFocus
                className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                onChange={(event) => setPickerSearch(event.target.value)}
                placeholder={`Search ${title.toLowerCase()}...`}
                type="search"
                value={pickerSearch}
              />
            </label>
          </div>
          <div className="max-h-[52vh] overflow-y-auto px-4 py-3">
            {results.length ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {results.map((item) => {
                  const selected = selectedClinicalIds.includes(item.id);

                  return (
                    <button
                      className={`min-h-11 rounded-md border px-3 py-2 text-left text-sm font-semibold ${selected ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white text-slate-800 hover:border-brand-200 hover:bg-brand-50'}`}
                      key={item.id}
                      onClick={() => {
                        if (isClinicalPicker) {
                          toggleMasterItem(pickerSheet.section, item.id, !selected);
                        } else {
                          selectMedicine(pickerSheet.index, item.id);
                          closePicker();
                        }
                      }}
                      type="button"
                    >
                      {titleForSetting(item)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
                No matching {title.toLowerCase()} found.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3">
            <button
              className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={addCustom}
              type="button"
            >
              <AddIcon /> Add Custom
            </button>
            <button
              className="h-9 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
              onClick={closePicker}
              type="button"
            >
              Done
            </button>
          </div>
        </section>
      </div>
    );
  };

  return (
    <section className="visit-workspace min-w-0 pb-4 lg:pb-20">
      <PatientHeader patient={patient} billing={billingSummary} allergyText={activeAllergyText}>
        <div className="hidden min-w-0 grid-cols-2 gap-x-4 gap-y-2 text-sm font-medium sm:grid">
          <span className="flex items-center gap-2 font-semibold">
            <FiClipboard aria-hidden="true" className="shrink-0" />
            {visit.visitType === 'FOLLOW_UP' ? 'Follow-up' : 'New consultation'}
          </span>
          <span className="flex items-center gap-2">
            <FaClock aria-hidden="true" className="shrink-0 text-brand-200" />
            {formatVisitDateTime(visit.startedAt || visit.createdAt)}
          </span>
          <span className="flex items-center gap-2 wrap-anywhere">
            <FiUser aria-hidden="true" className="shrink-0 text-brand-200" />
            {doctorName}
          </span>
          <span className="flex items-center gap-2 wrap-anywhere">
            <FiMapPin aria-hidden="true" className="shrink-0 text-brand-200" />
            {branchName}
          </span>
        </div>
        <details className="w-full min-w-0 text-sm sm:hidden">
          <summary className="cursor-pointer py-1 font-semibold text-brand-100">
            {visit.visitType === 'FOLLOW_UP' ? 'Follow-up' : 'Consultation'} &middot;{' '}
            {formatVisitDateTime(visit.startedAt || visit.createdAt)}
          </summary>
          <p className="wrap-anywhere text-brand-100">
            {doctorName} &middot; {branchName}
          </p>
        </details>
      </PatientHeader>

      {locked ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm sm:px-4 sm:py-3">
          <div>
            <p className="text-sm font-semibold text-brand-900 wrap-anywhere sm:text-base">
              {visit.visitNumber} · {isCompleted ? 'Completed' : 'Cancelled'}
            </p>
            <p className="hidden text-sm text-slate-500 sm:block">
              {isCompleted ? 'Read-only visit. You can still add documents.' : 'Read-only visit.'}
            </p>
          </div>
          {isCompleted && (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <button
                className="inline-flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-xl border border-brand-700 bg-white px-2 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50 sm:px-3"
                onClick={() => navigate(`/app/visits/${visit.id}/prescription`)}
                type="button"
              >
                <ViewIcon /> View prescription
              </button>
              <button
                className="min-h-11 flex-auto rounded-xl bg-brand-700 px-3 py-2 text-sm font-semibold text-white"
                onClick={() => navigate(`/app/patients/${patient.id}/billing`)}
                type="button"
              >
                Billing
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold wrap-anywhere">
          {visit.visitNumber}
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs text-amber-900">
            In progress
          </span>
        </p>
      )}

      <nav
        aria-label="Visit steps"

        className="mt-3 grid scroll-mt-20 grid-cols-4 gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm sm:p-1.5 sticky top-[calc(3.5rem+env(safe-area-inset-top))] sm:top-[calc(4rem+env(safe-area-inset-top))] z-10"
      >
        {steps.map((item, index) => (
          <button
            key={item.key}
            type="button"
            aria-label={
              index +
              1 +
              ' ' +
              item.label +
              (item.shortLabel !== item.label ? ' - ' + item.shortLabel : '')
            }
            aria-current={step === item.key ? 'step' : undefined}
            disabled={isSaving || isDocumentSaving}
            onClick={() => void saveAndSetStep(item.key)}
            className={
              'flex min-h-11 items-center justify-center gap-1.5 rounded-xl sm:px-2 text-xs font-semibold md:text-sm ' +
              (step === item.key ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-brand-50')
            }
          >
            <span
              className={
                'hidden sm:grid size-5 shrink-0 place-items-center rounded-full text-xs sm:size-6 ' +
                (step === item.key ? 'bg-white text-brand-800' : 'bg-slate-100')
              }
            >
              {index + 1}
            </span>
            <span className="sm:hidden">{item.shortLabel}</span>
            <span className="hidden sm:inline">{item.label}</span>
          </button>
        ))}
      </nav>

      <form
        ref={stepContent}
        className="mt-3 scroll-mt-32 sm:scroll-mt-40"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (!locked && !isDocumentSaving) void saveVisit(false);
        }}
      >
        <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1fr)_16rem] 2xl:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 overflow-hidden">
            {locked && !isDocumentsStep ? (
              renderRecordedStep()
            ) : (
              <>
                {step === 'OBSERVATION' ? renderObservationStep() : null}
                {step === 'EXAMINATION' ? renderExaminationStep() : null}
                {step === 'TREATMENT' ? renderTreatmentStep() : null}
                {step === 'DOCUMENTS' ? renderDocumentsStep() : null}
              </>
            )}
          </div>
          {renderPreviousVisits()}
        </div>

        <div className="visit-actions fixed bottom-0 left-0 right-0 z-20 flex min-w-0 items-center gap-2 border-t border-slate-200 bg-white/95 px-3 py-2.5 shadow-[0_-6px_24px_#2638480d] sm:px-6 backdrop-blur pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:left-[var(--sidebar-width)]">
          <button
            aria-label="Back"
            className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:gap-2 sm:px-4 sm:text-sm"
            onClick={closeVisit}
            disabled={isSaving || isDocumentSaving}
            title="Back"
            type="button"
          >
            <FaArrowLeft aria-hidden="true" />
            <span className={locked ? '' : 'hidden sm:inline'}>Back</span>
          </button>
          <div className="min-w-0 flex-1 overflow-x-auto">
            <div className="flex w-max min-w-full justify-end gap-1.5 sm:gap-2">
              {stepIndex > 0 ? (
                <button
                  aria-label="Previous step"
                  className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:text-slate-400 sm:gap-2 sm:px-4 sm:text-sm"
                  disabled={isSaving || isDocumentSaving}
                  onClick={() => void goToPreviousStep()}
                  title="Previous"
                  type="button"
                >
                  <FaArrowLeft className="hidden sm:block" aria-hidden="true" />
                  <span>
                    {locked ? (
                      'Previous'
                    ) : (
                      <>
                        <span className="sm:hidden">Prev</span>
                        <span className="hidden sm:inline">Previous</span>
                      </>
                    )}
                  </span>
                </button>
              ) : null}
              {!locked && (
                <button
                  aria-label="Save draft"
                  className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-brand-700 px-2 text-xs font-semibold text-brand-800 hover:bg-brand-50 disabled:border-slate-300 disabled:text-slate-400 sm:gap-2 sm:px-4 sm:text-sm"
                  disabled={isCompleted || isSaving}
                  title="Save draft"
                  type="submit"
                >
                  <FaFileMedicalAlt className="hidden sm:block" aria-hidden="true" />{' '}
                  <span>{isSaving ? 'Saving...' : 'Save draft'}</span>
                </button>
              )}
              {!isDocumentsStep && (locked || !canCompleteVisit) && stepIndex < steps.length - 1 ? (
                <button
                  aria-label={(locked ? 'Go to ' : 'Save and go to ') + steps[stepIndex + 1]?.label}
                  className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-brand-700 px-2 text-xs font-semibold text-white hover:bg-brand-800 disabled:bg-slate-300 sm:gap-2 sm:px-4 sm:text-sm"
                  disabled={isSaving || isDocumentSaving}
                  title={`Next: ${steps[stepIndex + 1]?.label}`}
                  onClick={() => void goToNextStep()}
                  type="button"
                >
                  <span>
                    {isSaving ? (
                      'Saving...'
                    ) : (
                      <>
                        Next
                        <span className="hidden sm:inline">
                          {' '}
                          &middot; {steps[stepIndex + 1]?.label}
                        </span>
                      </>
                    )}
                  </span>{' '}
                  <FaArrowRight aria-hidden="true" />
                </button>
              ) : canCompleteVisit ? (
                <button
                  aria-label="Complete visit"
                  className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-brand-700 px-2 text-xs font-semibold text-white disabled:bg-slate-300 sm:gap-2 sm:px-4 sm:text-sm"
                  disabled={isCompleted || isSaving}
                  onClick={() => void saveVisit(true)}
                  title="Complete visit"
                  type="button"
                >
                  <FaRegCheckSquare className="hidden sm:block" aria-hidden="true" />{' '}
                  <span>{isSaving ? 'Saving...' : 'Complete'}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </form>
      {renderPickerSheet()}
    </section>
  );
};

import { useCallback, useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaFilePdf, FaRedo } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';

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
  type Visit,
} from '../infrastructure/clinical.api';

const formatDate = (value?: string) => {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const patientName = (patient: Patient) => `${patient.firstName} ${patient.lastName ?? ''}`.trim();

const doctorTitle = (doctorName: string) =>
  doctorName.trim().toLowerCase().startsWith('dr.') ? doctorName.trim() : `Dr. ${doctorName}`;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const settingTitle = (setting?: ClinicalSetting) =>
  setting?.name ?? setting?.medicineName ?? setting?.advice ?? setting?.code ?? '';

const clinicalText = (items: ClinicalItem[] | undefined, settings: ClinicalSetting[]) =>
  items
    ?.map(
      (item) =>
        item.customText?.trim() ||
        settingTitle(settings.find((setting) => setting.id === item.masterId)),
    )
    .filter(Boolean) ?? [];

const medicineName = (medicine: MedicineLine) =>
  `${medicine.medicineName}${medicine.strength ? ` ${medicine.strength}` : ''}`.trim();

const hasText = (value?: string) => Boolean(value?.trim());

const hasMedicineData = (medicine: MedicineLine) =>
  hasText(medicineName(medicine)) ||
  hasText(medicine.dosage) ||
  hasText(medicine.frequencyText) ||
  hasText(medicine.duration) ||
  hasText(medicine.instruction);

const htmlListSection = (title: string, items: string[]) =>
  items.length
    ? `<section class="section avoid-break"><h2>${escapeHtml(title)}</h2><ul>${items
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul></section>`
    : '';

const htmlMedicineRows = (medicines: MedicineLine[] | undefined) =>
  medicines?.filter(hasMedicineData).length
    ? medicines
        .filter(hasMedicineData)
        .map(
          (medicine, index) => `
            <tr>
              <td>${index + 1}</td>
              <td><strong>${escapeHtml(medicineName(medicine) || 'Medicine')}</strong>${medicine.instruction ? `<div class="muted">${escapeHtml(medicine.instruction)}</div>` : ''}</td>
              <td>${escapeHtml(medicine.dosage || '')}</td>
              <td>${escapeHtml(medicine.frequencyText || '')}</td>
              <td>${escapeHtml(medicine.duration || '')}</td>
            </tr>
          `,
        )
        .join('')
    : '';

const htmlMedicineSection = (medicines: MedicineLine[] | undefined) => {
  const rows = htmlMedicineRows(medicines);

  if (!rows) {
    return '';
  }

  return `
    <section class="section avoid-break">
      <h2>Rx</h2>
      <table>
        <colgroup>
          <col class="col-index" />
          <col class="col-medicine" />
          <col />
          <col />
          <col />
        </colgroup>
        <thead><tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
};

const buildPrescriptionHtml = ({
  advice,
  clinicName,
  complaints,
  diagnoses,
  doctorName,
  patient,
  showFooter,
  showLogo,
  treatments,
  visit,
}: {
  advice: string[];
  clinicName: string;
  complaints: string[];
  diagnoses: string[];
  doctorName: string;
  patient: Patient;
  showFooter: boolean;
  showLogo: boolean;
  treatments: string[];
  visit: Visit;
}) => {
  const title = `Prescription-${patient.patientNumber}-${visit.visitNumber}`;
  const patientDetails = [
    { label: 'Patient', value: patientName(patient) },
    { label: 'Patient No', value: patient.patientNumber },
    {
      label: 'Age / Gender',
      value: [patient.age ? `${patient.age}` : '', patient.gender].filter(Boolean).join(' / '),
    },
    { label: 'Mobile', value: patient.mobile },
    { label: 'Visit Type', value: visit.visitType },
    { label: 'Doctor', value: doctorName },
    { label: 'Clinic', value: clinicName },
    { label: 'Started', value: formatDate(visit.startedAt) },
    { label: 'Completed', value: visit.completedAt ? formatDate(visit.completedAt) : '' },
    { label: 'Status', value: visit.status },
  ].filter((item) => hasText(item.value) && item.value !== '-');
  const patientGrid = patientDetails
    .map(
      (item) =>
        `<div><p class="label">${escapeHtml(item.label)}</p><p class="value">${escapeHtml(item.value)}</p></div>`,
    )
    .join('');
  const contentSections = [
    htmlListSection('Complaints', complaints),
    htmlListSection('Diagnosis', diagnoses),
    htmlMedicineSection(visit.medicines),
    htmlListSection('Treatment / Procedure', treatments),
    htmlListSection('Advice', advice),
  ].join('');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body { width: 100%; }
    body { margin: 0; color: #0f172a; font-family: Arial, Helvetica, sans-serif; font-size: 11.5px; line-height: 1.38; }
    .page { width: 100%; min-height: 273mm; display: flex; flex-direction: column; }
    .letterhead { display: flex; justify-content: space-between; gap: 14px; border-bottom: 2px solid #0f766e; padding-bottom: 10px; }
    .brand { display: flex; gap: 12px; align-items: center; }
    .logo { width: 48px; height: 48px; border-radius: 8px; background: #0f766e; color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 16px; }
    h1, h2, p { margin: 0; }
    h1 { font-size: 20px; letter-spacing: 0; }
    .clinic-subtitle { color: #475569; margin-top: 3px; }
    .doc-title { text-align: right; }
    .doc-title strong { display: block; color: #0f766e; font-size: 16px; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px 12px; }
    .patient { margin-top: 10px; border: 1px solid #cbd5e1; border-radius: 7px; padding: 9px; }
    .label { color: #64748b; font-size: 9px; text-transform: uppercase; font-weight: 700; }
    .value { margin-top: 2px; font-weight: 700; word-break: break-word; }
    .section { margin-top: 12px; }
    .section h2 { color: #0f766e; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    ul { margin: 6px 0 0; padding-left: 16px; }
    li { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 7px; table-layout: auto; }
    th { background: #f0fdfa; color: #134e4a; text-align: left; font-size: 10px; text-transform: uppercase; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; overflow-wrap: anywhere; word-break: normal; }
    th:first-child, td:first-child { text-align: center; }
    .col-index { width: 30px; }
    .col-medicine { width: 36%; }
    .muted { color: #64748b; font-weight: 400; }
    .center { text-align: center; }
    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    .footer { margin-top: auto; padding-top: 24px; }
    .signature { display: flex; justify-content: flex-end; margin-top: 22px; }
    .signature div { min-width: 180px; border-top: 1px solid #334155; padding-top: 8px; text-align: center; font-weight: 700; }
    .note { border-top: 1px solid #e2e8f0; color: #64748b; font-size: 10px; margin-top: 14px; padding-top: 7px; text-align: center; }
    @media print {
      .page { min-height: auto; }
      .avoid-break { break-inside: avoid; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header class="letterhead">
      <div class="brand">
        ${showLogo ? '<div class="logo">CF</div>' : ''}
        <div>
          <h1>${escapeHtml(clinicName)}</h1>
          <p class="clinic-subtitle">${doctorName ? escapeHtml(doctorTitle(doctorName)) : 'Clinical prescription'}</p>
        </div>
      </div>
      <div class="doc-title">
        <strong>Rx</strong>
        <p>${escapeHtml(visit.visitNumber)} | ${escapeHtml(formatDate(visit.createdAt))}</p>
      </div>
    </header>

    <section class="patient grid">${patientGrid}</section>
    ${contentSections}

    <footer class="footer">
      <div class="signature"><div>${doctorName ? escapeHtml(doctorTitle(doctorName)) : 'Doctor Signature'}</div></div>
      ${showFooter ? '<p class="note">Please follow the prescribed instructions and contact the clinic for any concern.</p>' : ''}
    </footer>
  </main>
  <script>
    window.onload = () => {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;
};

export const PrescriptionPage = () => {
  const { visitId } = useParams();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<Visit>();
  const [patient, setPatient] = useState<Patient>();
  const [showLogo, setShowLogo] = useState(true);
  const [showFooter, setShowFooter] = useState(true);
  const [masters, setMasters] = useState<Record<string, ClinicalSetting[]>>({});
  const [options, setOptions] = useState<AppointmentOptions>({
    branches: [],
    doctors: [],
    patients: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    if (!visitId) {
      return;
    }

    setIsLoading(true);

    try {
      const visitResponse = await visitsApi.get(visitId);
      const [profile, optionsResponse, complaints, diagnoses, treatments, advice] =
        await Promise.all([
          patientsApi.get(visitResponse.data.visit.patientId),
          appointmentsApi.options(),
          clinicalSettingsApi.list('COMPLAINT'),
          clinicalSettingsApi.list('DIAGNOSIS'),
          clinicalSettingsApi.list('TREATMENT'),
          clinicalSettingsApi.list('ADVICE'),
        ]);

      setVisit(visitResponse.data.visit);
      setPatient(profile.data.patient);
      setOptions(optionsResponse.data);
      setMasters({
        COMPLAINT: complaints.data.settings,
        DIAGNOSIS: diagnoses.data.settings,
        TREATMENT: treatments.data.settings,
        ADVICE: advice.data.settings,
      });
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load prescription.'));
    } finally {
      setIsLoading(false);
    }
  }, [showError, visitId]);

  useEffect(() => {
    void load();
  }, [load]);

  const prescription = useMemo(() => {
    if (!visit) {
      return undefined;
    }

    return {
      advice: clinicalText(visit.advice, masters.ADVICE ?? []),
      complaints: clinicalText(visit.complaints, masters.COMPLAINT ?? []),
      diagnoses: clinicalText(visit.diagnoses, masters.DIAGNOSIS ?? []),
      treatments: clinicalText(visit.treatments, masters.TREATMENT ?? []),
    };
  }, [masters, visit]);
  const visibleMedicines = useMemo(
    () => visit?.medicines?.filter(hasMedicineData) ?? [],
    [visit?.medicines],
  );
  const clinicName =
    options.branches.find((branch) => branch.id === visit?.branchId)?.name ?? 'CareFlow Clinic';
  const doctorName = options.doctors.find((doctor) => doctor.id === visit?.doctorId)?.name ?? '';

  const printPrescription = () => {
    if (!patient || !prescription || !visit) {
      return;
    }

    if (window.matchMedia('(max-width: 767px)').matches) {
      document.body.classList.add('prescription-print-mode');

      const cleanupPrintMode = () => {
        document.body.classList.remove('prescription-print-mode');
        window.removeEventListener('afterprint', cleanupPrintMode);
      };

      window.addEventListener('afterprint', cleanupPrintMode);
      window.print();
      window.setTimeout(cleanupPrintMode, 1200);
      return;
    }

    const printWindow = window.open('', '_blank', 'width=900,height=1200');

    if (!printWindow) {
      showError('Unable to open prescription PDF window. Please allow popups and try again.');
      return;
    }

    printWindow.document.open();
    printWindow.document.write(
      buildPrescriptionHtml({
        ...prescription,
        clinicName,
        doctorName,
        patient,
        showFooter,
        showLogo,
        visit,
      }),
    );
    printWindow.document.close();
  };

  if (isLoading) {
    return <PageLoader label="Loading prescription" />;
  }

  if (!visit || !patient || !prescription) {
    return <div className="p-6 text-sm text-slate-500">Prescription is not available.</div>;
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          aria-label="Back to visit"
          className="grid h-10 w-10 place-items-center rounded-md bg-slate-100 text-slate-700"
          onClick={() => navigate(`/app/visits/${visit.id}`)}
          title="Back to visit"
          type="button"
        >
          <FaArrowLeft aria-hidden="true" />
        </button>
        <div className="flex flex-wrap items-center justify-end gap-2 text-xs sm:text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              checked={showLogo}
              type="checkbox"
              onChange={(event) => setShowLogo(event.target.checked)}
            />{' '}
            Show logo
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              checked={showFooter}
              type="checkbox"
              onChange={(event) => setShowFooter(event.target.checked)}
            />{' '}
            Show footer
          </label>
          <button
            aria-label="Refresh prescription"
            className="grid h-10 w-10 place-items-center rounded-md border border-teal-700 bg-white font-semibold text-teal-700"
            onClick={load}
            title="Refresh"
            type="button"
          >
            <FaRedo aria-hidden="true" />
          </button>
          <button
            aria-label="Save PDF or print"
            className="grid h-10 w-10 place-items-center rounded-md bg-teal-700 font-semibold text-white"
            onClick={printPrescription}
            title="Save PDF / Print"
            type="button"
          >
            <FaFilePdf aria-hidden="true" />
          </button>
        </div>
      </div>

      <article className="prescription-print-sheet mx-auto w-full max-w-[210mm] overflow-hidden bg-white p-4 text-slate-900 shadow-sm sm:min-h-[297mm] sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-5 border-b-2 border-teal-700 pb-5">
          <div className="flex items-center gap-3">
            {showLogo ? (
              <div className="grid h-14 w-14 place-items-center rounded-lg bg-teal-700 text-xl font-bold text-white">
                CF
              </div>
            ) : null}
            <div>
              <h1 className="text-xl font-bold tracking-normal sm:text-2xl">{clinicName}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {doctorName ? doctorTitle(doctorName) : 'Clinical prescription'}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-base font-bold text-teal-700 sm:text-lg">Rx</p>
            <p className="mt-1 text-sm text-slate-500">
              {visit.visitNumber} | {formatDate(visit.createdAt)}
            </p>
          </div>
        </header>

        <div className="mt-5 grid gap-3 rounded-lg border border-slate-300 p-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Patient</p>
            <p className="font-semibold">{patientName(patient)}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Patient No</p>
            <p className="font-semibold">{patient.patientNumber}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Age / Gender</p>
            <p className="font-semibold">
              {patient.age ?? '-'} / {patient.gender}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Mobile</p>
            <p className="font-semibold">{patient.mobile}</p>
          </div>
          {doctorName ? (
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Doctor</p>
              <p className="font-semibold">{doctorTitle(doctorName)}</p>
            </div>
          ) : null}
          {clinicName ? (
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Clinic</p>
              <p className="font-semibold">{clinicName}</p>
            </div>
          ) : null}
        </div>

        <div className="mt-5 grid gap-5">
          {prescription.complaints.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-teal-700">
                Complaints
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {prescription.complaints.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {prescription.diagnoses.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-teal-700">
                Diagnosis
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {prescription.diagnoses.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {visibleMedicines.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-teal-700">
                Rx
              </h2>
              <div className="mt-3 overflow-hidden rounded-md border border-slate-300">
                <table className="w-full table-auto text-left text-[11px] leading-4 sm:text-sm sm:leading-5">
                  <colgroup>
                    <col className="w-8 sm:w-12" />
                    <col className="w-[36%]" />
                    <col />
                    <col />
                    <col />
                  </colgroup>
                  <thead className="bg-teal-50 text-[10px] font-bold uppercase text-teal-900 sm:text-xs">
                    <tr>
                      <th className="px-2 py-2">#</th>
                      <th className="px-2 py-2">Medicine</th>
                      <th className="px-2 py-2">Dosage</th>
                      <th className="hidden px-2 py-2 sm:table-cell">Frequency</th>
                      <th className="hidden px-2 py-2 sm:table-cell">Duration</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMedicines.map((medicine, index) => (
                      <tr
                        className="border-t border-slate-200"
                        key={`${medicine.medicineName}-${index}`}
                      >
                        <td className="px-2 py-2 text-center align-top">{index + 1}</td>
                        <td className="break-words px-2 py-2 align-top font-semibold">
                          {medicineName(medicine) || 'Medicine'}
                          {medicine.instruction ? (
                            <p className="mt-1 text-xs font-normal text-slate-500">
                              {medicine.instruction}
                            </p>
                          ) : null}
                          <div className="mt-1 space-y-0.5 text-[11px] font-medium text-slate-600 sm:hidden">
                            {medicine.frequencyText ? <p>{medicine.frequencyText}</p> : null}
                            {medicine.duration ? <p>{medicine.duration}</p> : null}
                          </div>
                        </td>
                        <td className="break-words px-2 py-2 align-top">{medicine.dosage}</td>
                        <td className="hidden break-words px-2 py-2 align-top sm:table-cell">
                          {medicine.frequencyText}
                        </td>
                        <td className="hidden break-words px-2 py-2 align-top sm:table-cell">
                          {medicine.duration}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {prescription.treatments.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-teal-700">
                Treatment / Procedure
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {prescription.treatments.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          {prescription.advice.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-teal-700">
                Advice
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {prescription.advice.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <footer className="mt-16">
          <div className="flex justify-end">
            <div className="min-w-44 border-t border-slate-700 pt-2 text-center text-sm font-bold">
              {doctorName ? doctorTitle(doctorName) : 'Doctor Signature'}
            </div>
          </div>
          {showFooter ? (
            <p className="mt-5 border-t border-slate-200 pt-3 text-center text-xs text-slate-500">
              Please follow the prescribed instructions and contact the clinic for any concern.
            </p>
          ) : null}
        </footer>
      </article>
    </section>
  );
};

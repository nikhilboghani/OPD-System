import { useCallback, useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaFilePdf, FaRedo } from 'react-icons/fa';
import { useNavigate, useParams } from 'react-router-dom';

import { PageLoader } from '@/shared/components/Loader';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import {
  appointmentsApi,
  patientsApi,
  visitsApi,
  type AppointmentOptions,
  type MedicineLine,
  type Patient,
  type Visit,
} from '../infrastructure/clinical.api';

const formatPrescriptionDate = (value?: string) => {
  if (!value) {
    return '-';
  }

  return new Date(value).toLocaleDateString('en-GB');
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

const medicineName = (medicine: MedicineLine) =>
  `${medicine.medicineName}${medicine.strength ? ` ${medicine.strength}` : ''}`.trim();

const hasText = (value?: string): value is string => Boolean(value?.trim());

const clientLetterhead = {
  clinicName: 'Suryam Piles & Fistula Clinic',
  logoText: 'SURYAM',
  doctorName: 'Dr. Bijal H. Kadia',
  doctorDetails: [
    'M.B.B.S., M.S., FISCP',
    'Consultant Proctologist',
    'Specialist in Minimal Invasive Methods',
    'for Piles, Fissure and Fistula',
    'E-mail: bijalkadia@yahoo.co.in',
  ],
  helpline: 'Clinic Helpline: 99250 99000',
  branches: [
    {
      key: 'bapunagar',
      name: 'Bapunagar Appointment No.',
      phone: 'M. 99250 75444',
      address: 'Trimurti Complex, Nr Over Bridge, India Colony Road, Bapunagar, Ahmedabad.',
      time: 'Time: 11.00 am to 1.00 pm',
    },
    {
      key: 'navrangpura',
      name: 'Navrangpura Appointment No.',
      phone: 'M. 99250 75900',
      address:
        'Radhakishan Avenue, Premchandnagar Society, Besides Banker House, Opp. Mahanagar International, Stadium Road, Navrangpura.',
      time: 'Time: 6.00 pm to 7.00 pm',
    },
  ],
};

const hasMedicineData = (medicine: MedicineLine) =>
  hasText(medicineName(medicine)) ||
  hasText(medicine.dosage) ||
  hasText(medicine.frequencyText) ||
  hasText(medicine.duration) ||
  hasText(medicine.instruction);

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
  clinicName,
  doctorDetails,
  doctorName,
  patient,
  showFooter,
  showLogo,
  visit,
}: {
  clinicName: string;
  doctorDetails: string[];
  doctorName: string;
  patient: Patient;
  showFooter: boolean;
  showLogo: boolean;
  visit: Visit;
}) => {
  const title = `Prescription-${patient.patientNumber}-${visit.visitNumber}`;
  const footerBranches = clientLetterhead.branches;
  const genderLabel = patient.gender === 'MALE' ? 'M' : patient.gender === 'FEMALE' ? 'F' : patient.gender;
  const ageLabel = patient.age ? `${patient.age} yrs` : '-';
  const contentSections = htmlMedicineSection(visit.medicines);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body { width: 100%; }
    body { margin: 0; color: #0f172a; font-family: Arial, Helvetica, sans-serif; font-size: 11.5px; line-height: 1.38; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .page { width: 100%; min-height: 273mm; display: flex; flex-direction: column; }
    .letterhead { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 18px; border-bottom: 2px solid #be2b69; padding-bottom: 10px; }
    .brand { min-width: 0; display: flex; gap: 12px; align-items: center; }
    .logo-wrap { text-align: center; color: #be2b69; font-weight: 800; }
    .logo { position: relative; width: 62px; height: 62px; margin: 0 auto; }
    .logo::before { content: ""; position: absolute; inset: 0; background: #be2b69; clip-path: polygon(50% 0%, 57% 32%, 75% 7%, 68% 39%, 95% 25%, 75% 50%, 95% 75%, 68% 61%, 75% 93%, 57% 68%, 50% 100%, 43% 68%, 25% 93%, 32% 61%, 5% 75%, 25% 50%, 5% 25%, 32% 39%, 25% 7%, 43% 32%); }
    .logo::after { content: ""; position: absolute; inset: 19px; border-radius: 999px; background: #be2b69; box-shadow: 0 0 0 5px #fff inset; }
    .logo-name { margin-top: 3px; font-size: 10px; letter-spacing: 0; }
    h1, h2, p { margin: 0; }
    h1 { color: #be2b69; font-size: 20px; letter-spacing: 0; }
    .clinic-subtitle { color: #475569; margin-top: 3px; }
    .clinic-detail { color: #475569; margin-top: 3px; max-width: 390px; }
    .doc-title { max-width: 245px; text-align: right; }
    .doc-title strong { display: block; color: #be2b69; font-size: 16px; text-transform: uppercase; }
    .doc-detail { color: #be2b69; font-size: 10px; line-height: 1.25; }
    .patient { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 14px; margin-top: 24px; padding: 0 36px; font-size: 13px; }
    .patient-left p { margin-top: 5px; }
    .patient-date { white-space: nowrap; font-size: 13px; font-weight: 700; }
    .label-inline { font-weight: 700; }
    .gender-label { margin-left: 24px; }
    .section { margin-top: 12px; }
    .section h2 { color: #be2b69; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    ul { margin: 6px 0 0; padding-left: 16px; }
    li { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 7px; table-layout: auto; }
    th { background: #fff1f5; color: #9d174d; text-align: left; font-size: 10px; text-transform: uppercase; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; overflow-wrap: anywhere; word-break: normal; }
    th:first-child, td:first-child { text-align: center; }
    .col-index { width: 30px; }
    .col-medicine { width: 36%; }
    .muted { color: #64748b; font-weight: 400; }
    .center { text-align: center; }
    .avoid-break { break-inside: avoid; page-break-inside: avoid; }
    .footer { margin-top: auto; padding-top: 24px; }
    .clinic-footer { display: grid; grid-template-columns: 0.8fr 1fr 1fr; gap: 12px; align-items: end; color: #be2b69; font-size: 9.5px; line-height: 1.25; }
    .clinic-footer-card { border: 1px solid #e9a6c2; border-radius: 6px; padding: 7px; text-align: center; }
    .clinic-footer-card strong { display: block; }
    .helpline { color: #be2b69; font-weight: 700; margin-bottom: 8px; text-align: left; }
    .signature { display: flex; justify-content: flex-end; margin-top: 22px; }
    .signature div { min-width: 180px; border-top: 1px solid #334155; padding-top: 8px; text-align: center; font-weight: 700; }
    .note { border-top: 1px solid #e2e8f0; color: #64748b; font-size: 10px; margin-top: 14px; padding-top: 7px; text-align: center; }
    @media print {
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
        ${showLogo ? `<div class="logo-wrap"><div class="logo"></div><p class="logo-name">${escapeHtml(clientLetterhead.logoText)}</p></div>` : ''}
        <div>
          <h1>${escapeHtml(clinicName)}</h1>
          <p class="clinic-subtitle">Piles & Fistula Clinic</p>
        </div>
      </div>
      <div class="doc-title">
        <strong>${escapeHtml(doctorTitle(doctorName))}</strong>
        ${doctorDetails.map((line) => `<p class="doc-detail">${escapeHtml(line)}</p>`).join('')}
      </div>
    </header>

    <section class="patient">
      <div class="patient-left">
        <p><span class="label-inline">Patient:</span> ${escapeHtml(patientName(patient))}</p>
        <p><span class="label-inline">Age:</span> ${escapeHtml(ageLabel)} <span class="label-inline gender-label">Gender:</span> ${escapeHtml(genderLabel)}</p>
        <p><span class="label-inline">Unique ID:</span> ${escapeHtml(patient.patientNumber)}</p>
      </div>
      <p class="patient-date">Date: ${escapeHtml(formatPrescriptionDate(visit.createdAt))}</p>
    </section>
    ${contentSections}

    <footer class="footer">
      <div class="signature"><div>${doctorName ? escapeHtml(doctorTitle(doctorName)) : 'Doctor Signature'}</div></div>
      ${
        showFooter
          ? `<div class="clinic-footer">
              <div>
                <p class="helpline">${escapeHtml(clientLetterhead.helpline)}</p>
              </div>
              ${footerBranches
                .map(
                  (branch) => `
                    <div class="clinic-footer-card">
                      <strong>${escapeHtml(branch.name)}</strong>
                      <p>${escapeHtml(branch.phone)}</p>
                      <p>${escapeHtml(branch.address)}</p>
                      <p>${escapeHtml(branch.time)}</p>
                    </div>`,
                )
                .join('')}
            </div>`
          : ''
      }
    </footer>
  </main>
</body>
</html>`;
};

const printHtmlDocument = (html: string, onError: (message: string) => void) => {
  const printFrame = document.createElement('iframe');
  printFrame.setAttribute('title', 'Prescription print');
  printFrame.style.position = 'fixed';
  printFrame.style.right = '0';
  printFrame.style.bottom = '0';
  printFrame.style.width = '0';
  printFrame.style.height = '0';
  printFrame.style.border = '0';
  printFrame.style.opacity = '0';

  const cleanup = () => {
    window.setTimeout(() => {
      printFrame.remove();
    }, 500);
  };

  document.body.appendChild(printFrame);

  const printWindow = printFrame.contentWindow;
  const printDocument = printFrame.contentDocument ?? printWindow?.document;

  if (!printWindow || !printDocument) {
    cleanup();
    onError('Unable to prepare prescription print. Please try again.');
    return;
  }

  printWindow.addEventListener('afterprint', cleanup, { once: true });
  printDocument.open();
  printDocument.write(html);
  printDocument.close();

  const print = () => {
    printWindow.focus();
    printWindow.print();
    window.setTimeout(cleanup, 3000);
  };

  if (printDocument.readyState === 'complete') {
    window.requestAnimationFrame(print);
    return;
  }

  printFrame.addEventListener('load', () => window.requestAnimationFrame(print), { once: true });
};

export const PrescriptionPage = () => {
  const { visitId } = useParams();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<Visit>();
  const [patient, setPatient] = useState<Patient>();
  const [showLogo, setShowLogo] = useState(true);
  const [showFooter, setShowFooter] = useState(true);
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
      const [profile, optionsResponse] = await Promise.all([
        patientsApi.get(visitResponse.data.visit.patientId),
        appointmentsApi.options(),
      ]);

      setVisit(visitResponse.data.visit);
      setPatient(profile.data.patient);
      setOptions(optionsResponse.data);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load prescription.'));
    } finally {
      setIsLoading(false);
    }
  }, [showError, visitId]);

  useEffect(() => {
    void load();
  }, [load]);

  const visibleMedicines = useMemo(
    () => visit?.medicines?.filter(hasMedicineData) ?? [],
    [visit?.medicines],
  );
  const savedClinicName = options.clinic?.name?.trim();
  const clinicName =
    savedClinicName && savedClinicName !== 'CareFlow Clinic'
      ? savedClinicName
      : clientLetterhead.clinicName;
  const doctorName =
    options.doctors.find((doctor) => doctor.id === visit?.doctorId)?.name ??
    clientLetterhead.doctorName;
  const doctorDetails = clientLetterhead.doctorDetails;
  const genderLabel = patient?.gender === 'MALE' ? 'M' : patient?.gender === 'FEMALE' ? 'F' : patient?.gender;
  const ageLabel = patient?.age ? `${patient.age} yrs` : '-';

  const printPrescription = () => {
    if (!patient || !visit) {
      return;
    }

    printHtmlDocument(
      buildPrescriptionHtml({
        clinicName,
        doctorDetails,
        doctorName,
        patient,
        showFooter,
        showLogo,
        visit,
      }),
      showError,
    );
  };

  if (isLoading) {
    return <PageLoader label="Loading prescription" />;
  }

  if (!visit || !patient) {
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
            className="grid h-10 w-10 place-items-center rounded-md border border-[#be2b69] bg-white font-semibold text-[#be2b69]"
            onClick={load}
            title="Refresh"
            type="button"
          >
            <FaRedo aria-hidden="true" />
          </button>
          <button
            aria-label="Save PDF or print"
            className="grid h-10 w-10 place-items-center rounded-md bg-[#be2b69] font-semibold text-white"
            onClick={printPrescription}
            title="Save PDF / Print"
            type="button"
          >
            <FaFilePdf aria-hidden="true" />
          </button>
        </div>
      </div>

      <article className="prescription-print-sheet mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col overflow-hidden bg-white p-4 text-slate-900 shadow-sm sm:p-8">
        <header className="grid items-start gap-5 border-b-2 border-[#be2b69] pb-5 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 items-center gap-3">
            {showLogo ? (
              <div className="shrink-0 text-center text-[#be2b69]">
                <div
                  className="relative mx-auto h-[62px] w-[62px]"
                  style={{
                    background: '#be2b69',
                    clipPath:
                      'polygon(50% 0%, 57% 32%, 75% 7%, 68% 39%, 95% 25%, 75% 50%, 95% 75%, 68% 61%, 75% 93%, 57% 68%, 50% 100%, 43% 68%, 25% 93%, 32% 61%, 5% 75%, 25% 50%, 5% 25%, 32% 39%, 25% 7%, 43% 32%)',
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#be2b69]"
                    style={{ boxShadow: 'inset 0 0 0 5px #fff' }}
                  />
                </div>
                <p className="mt-1 text-[10px] font-extrabold leading-none">{clientLetterhead.logoText}</p>
              </div>
            ) : null}
            <div>
              <h1 className="text-xl font-bold tracking-normal text-[#be2b69] sm:text-2xl">
                {clinicName}
              </h1>
              <p className="mt-1 text-sm text-slate-500">Piles & Fistula Clinic</p>
            </div>
          </div>
          <div className="max-w-[245px] text-left md:text-right">
            <p className="text-base font-bold uppercase text-[#be2b69] sm:text-lg">
              {doctorTitle(doctorName)}
            </p>
            <div className="mt-1 space-y-0.5 text-xs leading-4 text-[#be2b69]">
              {doctorDetails.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
        </header>

        <div className="mt-8 grid gap-4 px-0 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:px-9">
          <div className="space-y-1.5">
            <p>
              <span className="font-bold">Patient:</span> {patientName(patient)}
            </p>
            <p>
              <span className="font-bold">Age:</span> {ageLabel}
              <span className="ml-6 font-bold">Gender:</span> {genderLabel}
            </p>
            <p>
              <span className="font-bold">Unique ID:</span> {patient.patientNumber}
            </p>
          </div>
          <p className="font-bold">Date: {formatPrescriptionDate(visit.createdAt)}</p>
        </div>

        <div className="mt-5 grid gap-5">
          {visibleMedicines.length ? (
            <section>
              <h2 className="border-b border-slate-200 pb-2 text-sm font-bold uppercase text-[#be2b69]">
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
                  <thead className="bg-pink-50 text-[10px] font-bold uppercase text-pink-900 sm:text-xs">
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

        </div>

        <footer className="mt-auto pt-12">
          <div className="flex justify-end">
            <div className="min-w-44 border-t border-slate-700 pt-2 text-center text-sm font-bold">
              {doctorName ? doctorTitle(doctorName) : 'Doctor Signature'}
            </div>
          </div>
          {showFooter ? (
            <div className="mt-8 grid gap-3 border-t border-pink-100 pt-4 text-[11px] leading-4 text-[#be2b69] md:grid-cols-[0.8fr_1fr_1fr]">
              <p className="font-bold">{clientLetterhead.helpline}</p>
              {clientLetterhead.branches.map((branch) => (
                <div className="rounded-md border border-pink-200 p-2 text-center" key={branch.name}>
                  <p className="font-bold">{branch.name}</p>
                  <p>{branch.phone}</p>
                  <p>{branch.address}</p>
                  <p>{branch.time}</p>
                </div>
              ))}
            </div>
          ) : null}
        </footer>
      </article>
    </section>
  );
};

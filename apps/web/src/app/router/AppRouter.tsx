import { Route, Routes } from 'react-router-dom';

import { DashboardPage } from '@/features/admin/presentation/DashboardPage';
import { ClinicDetailPage } from '@/features/admin/presentation/ClinicDetailPage';
import { ClinicsPage } from '@/features/admin/presentation/ClinicsPage';
import { CreateClinicPage } from '@/features/admin/presentation/CreateClinicPage';
import { AdminUsersPage } from '@/features/admin/presentation/AdminUsersPage';
import { UsersPage } from '@/features/admin/presentation/UsersPage';
import { AppointmentsPage } from '@/features/clinical/presentation/AppointmentsPage';
import { ClinicalSettingsPage } from '@/features/clinical/presentation/ClinicalSettingsPage';
import { PatientProfilePage } from '@/features/clinical/presentation/PatientProfilePage';
import { PatientsPage } from '@/features/clinical/presentation/PatientsPage';
import { VisitWorkspacePage } from '@/features/clinical/presentation/VisitWorkspacePage';
import { BillingPage } from '@/features/clinical/presentation/BillingPage';
import { PrescriptionPage } from '@/features/clinical/presentation/PrescriptionPage';
import { ChangePasswordPage } from '@/features/auth/presentation/ChangePasswordPage';
import { ForgotPasswordPage } from '@/features/auth/presentation/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/presentation/LoginPage';
import { ProtectedRoute } from '@/features/auth/presentation/ProtectedRoute';
import { AppShell } from '@/shared/components/AppShell';
import { UserRole } from '@proctology-opd/shared';

export const AppRouter = () => (
  <Routes>
    <Route path="/" element={<LoginPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route element={<ProtectedRoute roles={[UserRole.SUPER_ADMIN]} />}>
      <Route path="/admin" element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="clinics" element={<ClinicsPage />} />
        <Route path="clinics/new" element={<CreateClinicPage />} />
        <Route path="clinics/:clinicId" element={<ClinicDetailPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="change-password" element={<ChangePasswordPage />} />
      </Route>
    </Route>
    <Route element={<ProtectedRoute roles={[UserRole.ADMIN, UserRole.DOCTOR, UserRole.RECEPTIONIST]} />}>
      <Route path="/app" element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="patients/:patientId" element={<PatientProfilePage />} />
        <Route path="patients/:patientId/billing" element={<BillingPage />} />
        <Route path="appointments" element={<AppointmentsPage />} />
        <Route path="visits/:visitId" element={<ProtectedRoute roles={[UserRole.ADMIN, UserRole.DOCTOR]} />}>
          <Route index element={<VisitWorkspacePage />} />
        </Route>
        <Route path="visits/:visitId/prescription" element={<PrescriptionPage />} />
        <Route path="clinical-settings" element={<ClinicalSettingsPage />} />
        <Route path="users" element={<ProtectedRoute roles={[UserRole.ADMIN]} />}>
          <Route index element={<UsersPage />} />
        </Route>
        <Route path="change-password" element={<ChangePasswordPage />} />
      </Route>
    </Route>
  </Routes>
);

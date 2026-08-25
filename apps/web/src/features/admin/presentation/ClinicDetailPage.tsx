import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';

import { adminApi, type Branch, type Clinic } from '../infrastructure/admin.api';

export const ClinicDetailPage = () => {
  const { clinicId = '' } = useParams();
  const [clinic, setClinic] = useState<Clinic>();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const showError = useToastStore((state) => state.error);

  const load = useCallback(async () => {
    try {
      const [clinicResponse, userResponse] = await Promise.all([
        adminApi.getClinic(clinicId),
        adminApi.listClinicUsers(clinicId),
      ]);
      setClinic(clinicResponse.data.clinic);
      setBranches(clinicResponse.data.branches);
      setUsers(userResponse.data.users);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinic details.'));
    }
  }, [clinicId, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section>
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="text-2xl font-semibold">{clinic?.name ?? 'Clinic'}</h1>
          <p className="mt-2 text-sm text-slate-600">
            {clinic?.phone} - {clinic?.isActive ? 'Active' : 'Inactive'}
          </p>
        </div>

        <h2 className="mt-6 text-lg font-semibold">Branches</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {branches.map((branch) => (
            <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" key={branch.id}>
              <p className="font-medium">{branch.name}</p>
              <p className="mt-1 text-sm text-slate-600">{branch.address}</p>
              <p className="mt-1 text-sm text-slate-500">{branch.phone}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-6 text-lg font-semibold">Clinic Users</h2>
        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-100 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Username</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr className="border-t border-slate-200" key={user.id}>
                  <td className="p-3">
                    {user.firstName} {user.lastName}
                  </td>
                  <td className="p-3 text-slate-600">{user.username}</td>
                  <td className="p-3">{user.role}</td>
                  <td className="p-3">{user.isActive ? 'Active' : 'Inactive'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
    </section>
  );
};

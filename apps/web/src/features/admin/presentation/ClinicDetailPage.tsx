import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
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
    <PullToRefresh onRefresh={load}>
      <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <h1 className="break-words text-base font-semibold sm:text-lg">
          {clinic?.name ?? 'Clinic'}
        </h1>
        <p className="mt-1 break-words text-sm text-slate-600">
          {clinic?.phone} - {clinic?.isActive ? 'Active' : 'Inactive'}
        </p>
      </div>

      <h2 className="mt-4 text-base font-semibold">Branches</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {branches.map((branch) => (
          <div
            className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
            key={branch.id}
          >
            <p className="break-words font-medium">{branch.name}</p>
            <p className="mt-1 break-words text-sm text-slate-600">{branch.address}</p>
            <p className="mt-1 break-words text-sm text-slate-500">{branch.phone}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-4 text-base font-semibold">Clinic Users</h2>
      <div className="mt-3 grid gap-3 md:hidden">
        {users.map((user) => (
          <article className="rounded-lg border border-slate-200 bg-white p-4" key={user.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-slate-950">
                  {user.firstName} {user.lastName}
                </h3>
                <p className="mt-1 truncate text-sm text-slate-500">{user.username}</p>
                <p className="mt-2 text-sm font-medium text-slate-700">{user.role}</p>
              </div>
              <span
                className={`shrink-0 rounded-md px-3 py-1 text-xs font-semibold ${user.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
              >
                {user.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </article>
        ))}
        {!users.length ? (
          <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No users found.
          </p>
        ) : null}
      </div>

      <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Username</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={user.id}>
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
    </PullToRefresh>
  );
};

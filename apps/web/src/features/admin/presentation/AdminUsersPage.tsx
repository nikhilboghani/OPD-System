import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import type { CurrentUser } from '@/features/auth/domain/auth.types';
import { FieldError } from '@/shared/components/FieldError';
import {
  AddIcon,
  DeleteIcon,
  EditIcon,
  IconButton,
  SearchIcon,
  ViewIcon,
} from '@/shared/components/IconButton';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  getZodFieldErrors,
  type FieldErrors,
  userFormSchema,
} from '@/shared/utils/form-validation';

import {
  adminApi,
  clinicUserApi,
  type Clinic,
  type CreateUserInput,
} from '../infrastructure/admin.api';

const initialForm: CreateUserInput = {
  firstName: '',
  lastName: '',
  mobile: '',
  email: '',
  role: 'ADMIN',
};
const pageSize = 10;
const fieldLabels: Record<keyof Omit<CreateUserInput, 'role'>, string> = {
  firstName: 'First Name',
  lastName: 'Last Name',
  mobile: 'Mobile',
  email: 'Email',
};

export const AdminUsersPage = () => {
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [search, setSearch] = useState('');
  const [selectedClinicId, setSelectedClinicId] = useState('');
  const [form, setForm] = useState<CreateUserInput>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [modal, setModal] = useState<'ADD' | 'VIEW' | 'EDIT' | 'DELETE'>();
  const [selectedUser, setSelectedUser] = useState<CurrentUser>();
  const [currentPage, setCurrentPage] = useState(1);
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);

  const clinicById = useMemo(
    () => new Map(clinics.map((clinic) => [clinic.id, clinic.name])),
    [clinics],
  );

  const load = useCallback(async () => {
    try {
      const [usersResponse, clinicsResponse] = await Promise.all([
        adminApi.listAllClinicUsers(search),
        adminApi.listClinics(),
      ]);
      setUsers(usersResponse.data.users);
      setClinics(clinicsResponse.data.clinics);

      if (!selectedClinicId && clinicsResponse.data.clinics[0]) {
        setSelectedClinicId(clinicsResponse.data.clinics[0].id);
      }
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load users.'));
    }
  }, [search, selectedClinicId, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return users.slice(start, start + pageSize);
  }, [currentPage, users]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const closeModal = () => {
    setModal(undefined);
    setSelectedUser(undefined);
    setForm(initialForm);
    setFieldErrors({});
  };

  const openAdd = () => {
    setForm(initialForm);
    setSelectedUser(undefined);
    setFieldErrors({});
    setModal('ADD');
  };

  const openEdit = (user: CurrentUser) => {
    setSelectedUser(user);
    setSelectedClinicId(user.clinicId ?? selectedClinicId);
    setForm({
      firstName: user.firstName,
      lastName: user.lastName,
      mobile: user.mobile ?? '',
      email: user.email ?? '',
      role: user.role as CreateUserInput['role'],
    });
    setFieldErrors({});
    setModal('EDIT');
  };

  const saveUser = async (event: FormEvent) => {
    event.preventDefault();

    try {
      const parsed = userFormSchema.safeParse(form);

      if (!parsed.success) {
        setFieldErrors(getZodFieldErrors(parsed.error));
        return;
      }

      if (modal === 'EDIT' && selectedUser) {
        setFieldErrors({});
        await clinicUserApi.update(selectedUser.id, parsed.data);
        showSuccess('User updated successfully');
        closeModal();
        await load();
        return;
      }

      if (!selectedClinicId) {
        setFieldErrors({ clinicId: 'Clinic is required' });
        return;
      }

      setFieldErrors({});
      const response = await adminApi.createClinicUser(selectedClinicId, parsed.data);
      showSuccess(
        `Created ${response.data.user.username}. Default Password: ${response.data.defaultPassword}`,
      );
      closeModal();
      await load();
    } catch (error) {
      showError(
        getApiErrorMessage(error, 'Unable to save user. Please check the form and try again.'),
      );
    }
  };

  const deactivateUser = async () => {
    if (!selectedUser) {
      return;
    }

    try {
      await clinicUserApi.update(selectedUser.id, { isActive: false });
      showSuccess('User deactivated successfully');
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to delete user.'));
    }
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    void load();
  };

  const clearFieldError = (field: string) =>
    setFieldErrors((current) => {
      if (!current[field]) {
        return current;
      }

      const remaining = { ...current };
      delete remaining[field];
      return remaining;
    });

  const updateFormField = (field: keyof CreateUserInput, value: string) => {
    clearFieldError(field);
    setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <PullToRefresh onRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-950 md:hidden">Clinic Users</h2>
        </div>
        <button
          aria-label="Add user"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          onClick={openAdd}
          title="Add user"
          type="button"
        >
          <AddIcon /> <span className="hidden sm:inline">Add User</span>
        </button>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <form className="grid grid-cols-[1fr_auto] gap-2" onSubmit={handleSearch}>
          <input
            aria-label="Search users"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="Search users by name or username..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button
            aria-label="Search users"
            className="grid h-10 w-10 place-items-center rounded-md border border-slate-300 text-slate-700"
            title="Search"
            type="submit"
          >
            <SearchIcon />
          </button>
        </form>

        <div className="mt-4 grid gap-3 md:hidden">
          {paginatedUsers.map((user, index) => (
            <article
              className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm"
              key={user.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-slate-950">
                    {user.firstName} {user.lastName}
                  </h2>
                  <p className="mt-1 truncate text-sm text-slate-500">{user.username}</p>
                  <p className="mt-2 break-words text-sm text-slate-600">
                    {clinicById.get(user.clinicId ?? '') ?? '-'}
                  </p>
                  <p className="mt-2 inline-flex rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                    {user.role}
                  </p>
                </div>
                <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-500">
                  #{(currentPage - 1) * pageSize + index + 1}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${user.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                >
                  {user.isActive ? 'Active' : 'Inactive'}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <IconButton
                    label="View user"
                    onClick={() => {
                      setSelectedUser(user);
                      setModal('VIEW');
                    }}
                  >
                    <ViewIcon />
                  </IconButton>
                  <IconButton label="Edit user" onClick={() => openEdit(user)} tone="primary">
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    label="Delete user"
                    onClick={() => {
                      setSelectedUser(user);
                      setModal('DELETE');
                    }}
                    tone="danger"
                  >
                    <DeleteIcon />
                  </IconButton>
                </div>
              </div>
            </article>
          ))}
          {!users.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
              <p className="font-semibold text-slate-800">No users found</p>
              <p className="mt-1 text-sm text-slate-500">
                Create a clinic user or try another search.
              </p>
            </div>
          ) : null}
        </div>

        <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-16 px-3 py-3">Sr No</th>
                <th className="px-3 py-2.5">User</th>
                <th className="px-3 py-2.5">Clinic</th>
                <th className="px-3 py-2.5">Role</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedUsers.map((user, index) => (
                <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={user.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-500">
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <div>
                      <p className="font-semibold">
                        {user.firstName} {user.lastName}
                      </p>
                      <p className="text-xs text-slate-500">{user.username}</p>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {clinicById.get(user.clinicId ?? '') ?? '-'}
                  </td>
                  <td className="px-3 py-2.5">{user.role}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-md px-3 py-1 text-xs font-semibold ${user.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                    >
                      {user.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <IconButton
                        label="View user"
                        onClick={() => {
                          setSelectedUser(user);
                          setModal('VIEW');
                        }}
                      >
                        <ViewIcon />
                      </IconButton>
                      <IconButton label="Edit user" onClick={() => openEdit(user)} tone="primary">
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        label="Delete user"
                        onClick={() => {
                          setSelectedUser(user);
                          setModal('DELETE');
                        }}
                        tone="danger"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={users.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {(modal === 'ADD' || modal === 'EDIT') && (
        <Modal title={modal === 'ADD' ? 'Add User' : 'Edit User'} onClose={closeModal}>
          <form noValidate onSubmit={saveUser}>
            <label className="block text-sm font-medium text-slate-700">
              Clinic
              <RequiredMark />
              <select
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                disabled={modal === 'EDIT'}
                value={selectedClinicId}
                onChange={(event) => {
                  clearFieldError('clinicId');
                  setSelectedClinicId(event.target.value);
                }}
                required
              >
                <option value="">Select Clinic</option>
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors.clinicId} />
            </label>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {(['firstName', 'lastName', 'mobile', 'email'] as const).map((field) =>
                field === 'mobile' ? (
                  <label className="text-sm font-medium text-slate-700" key={field}>
                    {fieldLabels[field]}
                    <div className="mt-1">
                      <PhoneInput
                        placeholder={fieldLabels[field]}
                        value={form[field] ?? ''}
                        onChange={(value) => updateFormField(field, value)}
                      />
                    </div>
                    <FieldError message={fieldErrors[field]} />
                  </label>
                ) : (
                  <label className="text-sm font-medium text-slate-700" key={field}>
                    {fieldLabels[field]}
                    {field === 'firstName' || field === 'lastName' ? <RequiredMark /> : null}
                    <input
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                      placeholder={fieldLabels[field]}
                      type={field === 'email' ? 'email' : 'text'}
                      value={form[field] ?? ''}
                      onChange={(event) => updateFormField(field, event.target.value)}
                      required={field === 'firstName' || field === 'lastName'}
                    />
                    <FieldError message={fieldErrors[field]} />
                  </label>
                ),
              )}
            </div>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Role
              <RequiredMark />
              <select
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                value={form.role}
                onChange={(event) =>
                  updateFormField('role', event.target.value as CreateUserInput['role'])
                }
              >
                <option value="ADMIN">ADMIN</option>
                <option value="DOCTOR">DOCTOR</option>
                <option value="RECEPTIONIST">RECEPTIONIST</option>
              </select>
              <FieldError message={fieldErrors.role} />
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
                type="button"
                onClick={closeModal}
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
                type="submit"
              >
                {modal === 'ADD' ? 'Add User' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'VIEW' && selectedUser ? (
        <Modal title="User Details" onClose={closeModal}>
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <p>
              <span className="font-semibold">Name:</span> {selectedUser.firstName}{' '}
              {selectedUser.lastName}
            </p>
            <p>
              <span className="font-semibold">Username:</span> {selectedUser.username}
            </p>
            <p>
              <span className="font-semibold">Clinic:</span>{' '}
              {clinicById.get(selectedUser.clinicId ?? '') ?? '-'}
            </p>
            <p>
              <span className="font-semibold">Role:</span> {selectedUser.role}
            </p>
            <p>
              <span className="font-semibold">Mobile:</span> {selectedUser.mobile ?? '-'}
            </p>
            <p>
              <span className="font-semibold">Email:</span> {selectedUser.email ?? '-'}
            </p>
            <p>
              <span className="font-semibold">Status:</span>{' '}
              {selectedUser.isActive ? 'Active' : 'Inactive'}
            </p>
          </div>
        </Modal>
      ) : null}

      {modal === 'DELETE' && selectedUser ? (
        <Modal title="Delete User" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            This will deactivate {selectedUser.firstName} {selectedUser.lastName}. The account
            record will remain preserved.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold"
              type="button"
              onClick={closeModal}
            >
              Cancel
            </button>
            <button
              className="rounded-md bg-rose-700 px-4 py-2 text-sm font-semibold text-white"
              type="button"
              onClick={() => void deactivateUser()}
            >
              Delete
            </button>
          </div>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  AddIcon,
  DeleteIcon,
  EditIcon,
  IconButton,
  ViewIcon,
} from '@/shared/components/IconButton';
import { FieldError } from '@/shared/components/FieldError';
import { Modal } from '@/shared/components/Modal';
import { Pagination } from '@/shared/components/Pagination';
import { PhoneInput } from '@/shared/components/PhoneInput';
import { PullToRefresh } from '@/shared/components/PullToRefresh';
import { RequiredMark } from '@/shared/components/RequiredMark';
import { useToastStore } from '@/shared/components/toast.store';
import { getApiErrorMessage } from '@/shared/utils/api-error';
import {
  clinicFormSchema,
  editClinicBranchFormSchema,
  getZodFieldErrors,
  type FieldErrors,
} from '@/shared/utils/form-validation';

import {
  adminApi,
  type Branch,
  type Clinic,
  type CreateClinicInput,
} from '../infrastructure/admin.api';

const emptyBranch = { name: '', address: '', phone: '' };
const emptyClinicForm: CreateClinicInput = {
  name: '',
  phone: '',
  email: '',
  registrationNumber: '',
  address: '',
  branches: [emptyBranch],
};
const pageSize = 10;
const clinicFieldLabels: Record<keyof Omit<CreateClinicInput, 'branches'>, string> = {
  name: 'Clinic Name',
  phone: 'Phone',
  email: 'Email',
  registrationNumber: 'Registration Number',
  address: 'Address',
};
type BranchForm = {
  id?: string;
  name: string;
  address: string;
  phone?: string;
  isActive: boolean;
};

export const ClinicsPage = () => {
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [modal, setModal] = useState<'ADD' | 'VIEW' | 'EDIT' | 'DELETE'>();
  const [selectedClinic, setSelectedClinic] = useState<Clinic>();
  const [selectedBranches, setSelectedBranches] = useState<Branch[]>([]);
  const [branchForms, setBranchForms] = useState<BranchForm[]>([]);
  const [form, setForm] = useState<CreateClinicInput>(emptyClinicForm);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [currentPage, setCurrentPage] = useState(1);
  const showError = useToastStore((state) => state.error);
  const showSuccess = useToastStore((state) => state.success);

  const load = useCallback(async () => {
    try {
      const response = await adminApi.listClinics();
      setClinics(response.data.clinics);
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinics.'));
    }
  }, [showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredClinics = useMemo(
    () =>
      clinics.filter((clinic) => {
        const query = search.toLowerCase();
        const matchesSearch = [clinic.name, clinic.email, clinic.address, clinic.phone]
          .filter(Boolean)
          .some((value) => value!.toLowerCase().includes(query));
        const matchesStatus =
          status === 'ALL' || (status === 'ACTIVE' ? clinic.isActive : !clinic.isActive);
        return matchesSearch && matchesStatus;
      }),
    [clinics, search, status],
  );

  const paginatedClinics = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredClinics.slice(start, start + pageSize);
  }, [currentPage, filteredClinics]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, status]);

  const closeModal = () => {
    setModal(undefined);
    setSelectedClinic(undefined);
    setSelectedBranches([]);
    setBranchForms([]);
    setForm(emptyClinicForm);
    setFieldErrors({});
  };

  const openAdd = () => {
    setForm(emptyClinicForm);
    setFieldErrors({});
    setModal('ADD');
  };

  const openView = async (clinic: Clinic) => {
    try {
      const response = await adminApi.getClinic(clinic.id);
      setSelectedClinic(response.data.clinic);
      setSelectedBranches(response.data.branches);
      setModal('VIEW');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinic details.'));
    }
  };

  const openEdit = async (clinic: Clinic) => {
    try {
      const response = await adminApi.getClinic(clinic.id);
      setSelectedClinic(response.data.clinic);
      setSelectedBranches(response.data.branches);
      setBranchForms(
        response.data.branches.map((branch) => ({
          id: branch.id,
          name: branch.name,
          address: branch.address,
          phone: branch.phone ?? '',
          isActive: branch.isActive,
        })),
      );
      setForm({
        name: clinic.name,
        phone: clinic.phone,
        email: clinic.email ?? '',
        registrationNumber: clinic.registrationNumber ?? '',
        address: clinic.address ?? '',
        branches: [emptyBranch],
      });
      setFieldErrors({});
      setModal('EDIT');
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to load clinic for editing.'));
    }
  };

  const openDelete = (clinic: Clinic) => {
    setSelectedClinic(clinic);
    setModal('DELETE');
  };

  const saveClinic = async (event: FormEvent) => {
    event.preventDefault();

    try {
      if (modal === 'ADD') {
        const parsed = clinicFormSchema.safeParse(form);

        if (!parsed.success) {
          setFieldErrors(getZodFieldErrors(parsed.error));
          return;
        }

        setFieldErrors({});
        await adminApi.createClinic(parsed.data);
        showSuccess('Clinic created successfully');
      }

      if (modal === 'EDIT' && selectedClinic) {
        const parsedClinic = clinicFormSchema.omit({ branches: true }).safeParse({
          name: form.name,
          phone: form.phone,
          email: form.email,
          registrationNumber: form.registrationNumber,
          address: form.address,
        });
        const parsedBranches = editClinicBranchFormSchema.array().safeParse(branchForms);

        if (!parsedClinic.success) {
          setFieldErrors(getZodFieldErrors(parsedClinic.error));
          return;
        }

        if (!parsedBranches.success) {
          setFieldErrors(
            Object.fromEntries(
              Object.entries(getZodFieldErrors(parsedBranches.error)).map(([key, message]) => [
                `branches.${key}`,
                message,
              ]),
            ),
          );
          return;
        }

        setFieldErrors({});
        await adminApi.updateClinic(selectedClinic.id, {
          name: parsedClinic.data.name,
          phone: parsedClinic.data.phone,
          email: parsedClinic.data.email,
          registrationNumber: parsedClinic.data.registrationNumber,
          address: parsedClinic.data.address,
        });
        await Promise.all(
          parsedBranches.data.map((branch) =>
            branch.id
              ? adminApi.updateBranch(selectedClinic.id, branch.id, branch)
              : adminApi.createBranch(selectedClinic.id, {
                  name: branch.name,
                  address: branch.address,
                  phone: branch.phone,
                }),
          ),
        );
        showSuccess('Clinic updated successfully');
      }

      closeModal();
      await load();
    } catch (error) {
      showError(
        getApiErrorMessage(error, 'Unable to save clinic. Please check the form and try again.'),
      );
    }
  };

  const deactivateClinic = async () => {
    if (!selectedClinic) {
      return;
    }

    try {
      await adminApi.updateClinic(selectedClinic.id, { isActive: false });
      showSuccess('Clinic deactivated successfully');
      closeModal();
      await load();
    } catch (error) {
      showError(getApiErrorMessage(error, 'Unable to delete clinic.'));
    }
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

  const updateField = (field: keyof Omit<CreateClinicInput, 'branches'>, value: string) => {
    clearFieldError(field);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const updateBranch = (index: number, field: keyof typeof emptyBranch, value: string) =>
    setForm((current) => ({
      ...current,
      branches: current.branches.map((branch, branchIndex) =>
        branchIndex === index ? { ...branch, [field]: value } : branch,
      ),
    }));

  const updateBranchForm = (index: number, field: keyof BranchForm, value: string | boolean) =>
    setBranchForms((current) =>
      current.map((branch, branchIndex) =>
        branchIndex === index ? { ...branch, [field]: value } : branch,
      ),
    );

  const editableBranches: BranchForm[] =
    modal === 'ADD' ? form.branches.map((branch) => ({ ...branch, isActive: true })) : branchForms;

  const addBranch = () => {
    if (modal === 'ADD') {
      setForm((current) => ({ ...current, branches: [...current.branches, emptyBranch] }));
      return;
    }

    setBranchForms((current) => [...current, { name: '', address: '', phone: '', isActive: true }]);
  };

  const removeBranch = (index: number) => {
    if (modal === 'ADD') {
      setFieldErrors((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([key]) => !key.startsWith(`branches.${index}.`)),
        ),
      );
      setForm((current) => ({
        ...current,
        branches: current.branches.filter((_, branchIndex) => branchIndex !== index),
      }));
      return;
    }

    setBranchForms((current) => current.filter((_, branchIndex) => branchIndex !== index));
  };

  const updateEditableBranch = (
    index: number,
    field: keyof Pick<BranchForm, 'address' | 'name' | 'phone'>,
    value: string,
  ) => {
    clearFieldError(`branches.${index}.${field}`);

    if (modal === 'ADD') {
      updateBranch(index, field, value);
      return;
    }

    updateBranchForm(index, field, value);
  };

  return (
    <PullToRefresh onRefresh={load}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-950 md:hidden">Clinics</h2>
        </div>
        <button
          aria-label="Add clinic"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
          onClick={openAdd}
          title="Add clinic"
          type="button"
        >
          <AddIcon /> <span className="hidden sm:inline">Add Clinic</span>
        </button>
      </div>

      <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_auto]">
          <input
            aria-label="Search clinics"
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            placeholder="Search clinics by name, city, phone or email..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select
            aria-label="Filter clinics by status"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            value={status}
            onChange={(event) => setStatus(event.target.value as typeof status)}
          >
            <option value="ALL">Status: All</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        <div className="mt-4 grid gap-3 md:hidden">
          {paginatedClinics.map((clinic, index) => (
            <article
              className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm"
              key={clinic.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-slate-950">{clinic.name}</h2>
                  <p className="mt-1 break-words text-sm text-slate-500">{clinic.address ?? '-'}</p>
                  <p className="mt-3 text-sm font-medium text-slate-700">{clinic.phone}</p>
                  <p className="mt-1 break-words text-sm text-slate-500">{clinic.email ?? '-'}</p>
                </div>
                <span className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-500">
                  #{(currentPage - 1) * pageSize + index + 1}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-md bg-white p-3">
                  <p className="text-xs text-slate-500">Branches</p>
                  <p className="mt-1 font-semibold text-slate-900">{clinic.branchCount ?? 0}</p>
                </div>
                <div className="rounded-md bg-white p-3">
                  <p className="text-xs text-slate-500">Users</p>
                  <p className="mt-1 font-semibold text-slate-900">{clinic.userCount ?? 0}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${clinic.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                >
                  {clinic.isActive ? 'Active' : 'Inactive'}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <IconButton label="View clinic" onClick={() => void openView(clinic)}>
                    <ViewIcon />
                  </IconButton>
                  <IconButton
                    label="Edit clinic"
                    onClick={() => void openEdit(clinic)}
                    tone="primary"
                  >
                    <EditIcon />
                  </IconButton>
                  <IconButton
                    label="Delete clinic"
                    onClick={() => openDelete(clinic)}
                    tone="danger"
                  >
                    <DeleteIcon />
                  </IconButton>
                </div>
              </div>
            </article>
          ))}
          {!filteredClinics.length ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
              <p className="font-semibold text-slate-800">No clinics found</p>
              <p className="mt-1 text-sm text-slate-500">Add a clinic or adjust the filters.</p>
            </div>
          ) : null}
        </div>

        <div className="mt-3 hidden overflow-x-auto border-y border-slate-200 md:block">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <th className="w-16 px-3 py-3">Sr No</th>
                <th className="px-3 py-2.5">Clinic</th>
                <th className="px-3 py-2.5">Contact</th>
                <th className="px-3 py-2.5">Branches</th>
                <th className="px-3 py-2.5">Users</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedClinics.map((clinic, index) => (
                <tr className="border-t border-slate-100 hover:bg-slate-50/70" key={clinic.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-500">
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <div>
                      <p className="font-semibold">{clinic.name}</p>
                      <p className="text-xs text-slate-500">{clinic.address ?? '-'}</p>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">
                    <p>{clinic.phone}</p>
                    <p className="mt-1">{clinic.email ?? '-'}</p>
                  </td>
                  <td className="px-3 py-2.5 font-medium">{clinic.branchCount ?? 0}</td>
                  <td className="px-3 py-2.5 font-medium">{clinic.userCount ?? 0}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded-md px-3 py-1 text-xs font-semibold ${clinic.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                    >
                      {clinic.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <IconButton label="View clinic" onClick={() => void openView(clinic)}>
                        <ViewIcon />
                      </IconButton>
                      <IconButton
                        label="Edit clinic"
                        onClick={() => void openEdit(clinic)}
                        tone="primary"
                      >
                        <EditIcon />
                      </IconButton>
                      <IconButton
                        label="Delete clinic"
                        onClick={() => openDelete(clinic)}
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
          totalItems={filteredClinics.length}
          onPageChange={setCurrentPage}
        />
      </div>

      {(modal === 'ADD' || modal === 'EDIT') && (
        <Modal title={modal === 'ADD' ? 'Add Clinic' : 'Edit Clinic'} onClose={closeModal}>
          <form noValidate onSubmit={saveClinic}>
            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                {clinicFieldLabels.name}
                <RequiredMark />
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Clinic Name"
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  required
                />
                <FieldError message={fieldErrors.name} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                {clinicFieldLabels.phone}
                <RequiredMark />
                <div className="mt-1">
                  <PhoneInput
                    placeholder="Phone"
                    required
                    value={form.phone}
                    onChange={(value) => updateField('phone', value)}
                  />
                </div>
                <FieldError message={fieldErrors.phone} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                {clinicFieldLabels.email}
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Email"
                  type="email"
                  value={form.email ?? ''}
                  onChange={(event) => updateField('email', event.target.value)}
                />
                <FieldError message={fieldErrors.email} />
              </label>
              <label className="text-sm font-medium text-slate-700">
                {clinicFieldLabels.registrationNumber}
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Registration Number"
                  value={form.registrationNumber ?? ''}
                  onChange={(event) => updateField('registrationNumber', event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                {clinicFieldLabels.address}
                <input
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2"
                  placeholder="Address"
                  value={form.address ?? ''}
                  onChange={(event) => updateField('address', event.target.value)}
                />
              </label>
            </div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Branches</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Manage branch details attached to this clinic.
                </p>
              </div>
              <button
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                type="button"
                onClick={addBranch}
              >
                <AddIcon /> Add Branch
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {editableBranches.map((branch, index) => {
                const canRemoveBranch = modal === 'ADD' ? form.branches.length > 1 : !branch.id;

                return (
                  <div
                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
                    key={branch.id ?? index}
                  >
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-800">Branch {index + 1}</p>
                      <div className="flex items-center gap-1.5">
                        {modal === 'EDIT' ? (
                          <span
                            className={`rounded-md px-3 py-1 text-xs font-semibold ${branch.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
                          >
                            {branch.isActive ? 'Active' : 'Inactive'}
                          </span>
                        ) : null}
                        {canRemoveBranch ? (
                          <button
                            className="inline-flex items-center gap-2 rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                            type="button"
                            onClick={() => removeBranch(index)}
                          >
                            <DeleteIcon /> Remove
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <label className="text-sm font-medium text-slate-700">
                        Branch Name
                        <RequiredMark />
                        <input
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                          placeholder="Branch Name"
                          value={branch.name}
                          onChange={(event) =>
                            updateEditableBranch(index, 'name', event.target.value)
                          }
                          required
                        />
                        <FieldError message={fieldErrors[`branches.${index}.name`]} />
                      </label>
                      <label className="text-sm font-medium text-slate-700">
                        Phone
                        <div className="mt-1">
                          <PhoneInput
                            placeholder="Phone"
                            value={branch.phone ?? ''}
                            onChange={(value) => updateEditableBranch(index, 'phone', value)}
                          />
                        </div>
                        <FieldError message={fieldErrors[`branches.${index}.phone`]} />
                      </label>
                      <label className="text-sm font-medium text-slate-700 lg:col-span-2">
                        Address
                        <RequiredMark />
                        <input
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                          placeholder="Address"
                          value={branch.address}
                          onChange={(event) =>
                            updateEditableBranch(index, 'address', event.target.value)
                          }
                          required
                        />
                        <FieldError message={fieldErrors[`branches.${index}.address`]} />
                      </label>
                      {modal === 'EDIT' ? (
                        <label className="text-sm font-medium text-slate-700">
                          Status
                          <select
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                            value={branch.isActive ? 'ACTIVE' : 'INACTIVE'}
                            onChange={(event) =>
                              updateBranchForm(index, 'isActive', event.target.value === 'ACTIVE')
                            }
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                        </label>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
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
                {modal === 'ADD' ? 'Add Clinic' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal === 'VIEW' && selectedClinic ? (
        <Modal title="Clinic Details" onClose={closeModal}>
          <div className="grid gap-4 sm:grid-cols-2">
            <p>
              <span className="font-semibold">Clinic:</span> {selectedClinic.name}
            </p>
            <p>
              <span className="font-semibold">Phone:</span> {selectedClinic.phone}
            </p>
            <p>
              <span className="font-semibold">Email:</span> {selectedClinic.email ?? '-'}
            </p>
            <p>
              <span className="font-semibold">Status:</span>{' '}
              {selectedClinic.isActive ? 'Active' : 'Inactive'}
            </p>
            <p className="sm:col-span-2">
              <span className="font-semibold">Address:</span> {selectedClinic.address ?? '-'}
            </p>
          </div>
          <h3 className="mt-6 text-sm font-semibold uppercase text-slate-500">Branches</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {selectedBranches.map((branch) => (
              <div className="rounded-lg border border-slate-200 p-4" key={branch.id}>
                <p className="font-semibold">{branch.name}</p>
                <p className="mt-1 text-sm text-slate-600">{branch.address}</p>
                <p className="mt-1 text-sm text-slate-500">{branch.phone ?? '-'}</p>
              </div>
            ))}
          </div>
        </Modal>
      ) : null}

      {modal === 'DELETE' && selectedClinic ? (
        <Modal title="Delete Clinic" onClose={closeModal}>
          <p className="text-sm text-slate-600">
            This will deactivate {selectedClinic.name}. Existing records remain preserved.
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
              onClick={() => void deactivateClinic()}
            >
              Delete
            </button>
          </div>
        </Modal>
      ) : null}
    </PullToRefresh>
  );
};

import type { ReactNode } from 'react';
import type { IconType } from 'react-icons';
import {
  FaBuilding,
  FaChartPie,
  FaCheckCircle,
  FaCodeBranch,
  FaEdit,
  FaEye,
  FaHospital,
  FaLock,
  FaBars,
  FaPlus,
  FaTimes,
  FaTrash,
  FaUserMd,
  FaUsers,
  FaUserTie,
} from 'react-icons/fa';

type IconButtonProps = {
  children: ReactNode;
  label: string;
  tone?: 'neutral' | 'danger' | 'primary';
  onClick: () => void;
};

const toneClasses = {
  neutral: 'border-slate-200 text-slate-600 hover:bg-slate-50',
  danger: 'border-rose-200 text-rose-700 hover:bg-rose-50',
  primary: 'border-teal-200 text-teal-700 hover:bg-teal-50',
};

export const IconButton = ({ children, label, onClick, tone = 'neutral' }: IconButtonProps) => (
  <button
    aria-label={label}
    className={`grid h-9 w-9 place-items-center rounded-md border ${toneClasses[tone]}`}
    onClick={onClick}
    title={label}
    type="button"
  >
    {children}
  </button>
);

const makeIcon = (Icon: IconType, className = 'h-4 w-4') => {
  const Component = () => <Icon aria-hidden="true" className={className} />;
  return Component;
};

export const ViewIcon = makeIcon(FaEye);
export const EditIcon = makeIcon(FaEdit);
export const DeleteIcon = makeIcon(FaTrash);
export const AddIcon = makeIcon(FaPlus);
export const CloseIcon = makeIcon(FaTimes);
export const MenuIcon = makeIcon(FaBars, 'h-5 w-5');

export const DashboardIcon = makeIcon(FaChartPie, 'h-5 w-5');
export const ClinicIcon = makeIcon(FaHospital, 'h-5 w-5');
export const UsersIcon = makeIcon(FaUsers, 'h-5 w-5');
export const LockIcon = makeIcon(FaLock, 'h-5 w-5');
export const BranchIcon = makeIcon(FaCodeBranch, 'h-5 w-5');
export const ActiveIcon = makeIcon(FaCheckCircle, 'h-5 w-5');
export const DoctorIcon = makeIcon(FaUserMd, 'h-5 w-5');
export const AdminIcon = makeIcon(FaUserTie, 'h-5 w-5');
export const BuildingIcon = makeIcon(FaBuilding, 'h-5 w-5');

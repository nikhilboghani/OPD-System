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
  FaCalendarAlt,
  FaCog,
  FaChevronLeft,
  FaChevronRight,
  FaNotesMedical,
  FaLock,
  FaBars,
  FaPlus,
  FaPrint,
  FaRedo,
  FaSave,
  FaSearch,
  FaSignOutAlt,
  FaTimes,
  FaTrash,
  FaUserInjured,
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
  neutral: 'text-slate-600 hover:bg-slate-100',
  danger: 'text-rose-700 hover:bg-rose-50',
  primary: 'text-teal-700 hover:bg-teal-50',
};

export const IconButton = ({ children, label, onClick, tone = 'neutral' }: IconButtonProps) => (
  <button
    aria-label={label}
    className={`grid h-9 w-9 shrink-0 place-items-center rounded-md text-sm sm:h-8 sm:w-8 ${toneClasses[tone]}`}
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
export const SearchIcon = makeIcon(FaSearch);
export const SaveIcon = makeIcon(FaSave);
export const RefreshIcon = makeIcon(FaRedo);
export const PrintIcon = makeIcon(FaPrint);
export const PreviousIcon = makeIcon(FaChevronLeft);
export const NextIcon = makeIcon(FaChevronRight);
export const LogoutIcon = makeIcon(FaSignOutAlt);

export const DashboardIcon = makeIcon(FaChartPie, 'h-5 w-5');
export const ClinicIcon = makeIcon(FaHospital, 'h-5 w-5');
export const UsersIcon = makeIcon(FaUsers, 'h-5 w-5');
export const PatientIcon = makeIcon(FaUserInjured, 'h-5 w-5');
export const AppointmentIcon = makeIcon(FaCalendarAlt, 'h-5 w-5');
export const ClinicalIcon = makeIcon(FaNotesMedical, 'h-5 w-5');
export const SettingsIcon = makeIcon(FaCog, 'h-5 w-5');
export const LockIcon = makeIcon(FaLock, 'h-5 w-5');
export const BranchIcon = makeIcon(FaCodeBranch, 'h-5 w-5');
export const ActiveIcon = makeIcon(FaCheckCircle, 'h-5 w-5');
export const DoctorIcon = makeIcon(FaUserMd, 'h-5 w-5');
export const AdminIcon = makeIcon(FaUserTie, 'h-5 w-5');
export const BuildingIcon = makeIcon(FaBuilding, 'h-5 w-5');

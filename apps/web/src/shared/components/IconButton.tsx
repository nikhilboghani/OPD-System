import {
  FiGrid,
  FiHome,
  FiUsers,
  FiUser,
  FiCalendar,
  FiSettings,
  FiLock,
  FiLogOut,
  FiMenu,
  FiX,
  FiEdit,
  FiEye,
  FiSearch,
  FiTrash2,
  FiPlus,
  FiRefreshCw,
} from 'react-icons/fi';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { IconType } from 'react-icons';
import {
  FaBuilding,
  FaCheckCircle,
  FaCodeBranch,
  FaChevronLeft,
  FaChevronRight,
  FaNotesMedical,
  FaPrint,
  FaSave,
  FaStethoscope,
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
  primary: 'text-brand-700 hover:bg-brand-50',
};

const iconButtonClass =
  'grid size-11 shrink-0 place-items-center rounded-md text-base md:pointer-fine:size-9';

export const IconButton = ({ children, label, onClick, tone = 'neutral' }: IconButtonProps) => (
  <button
    aria-label={label}
    className={`${iconButtonClass} ${toneClasses[tone]}`}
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

export const ViewIcon = makeIcon(FiEye);

type ViewActionProps = { label: string } & (
  { to: string; onClick?: never } | { to?: never; onClick: () => void }
);

export function ViewAction({ label, to, onClick }: ViewActionProps) {
  if (to !== undefined) {
    return (
      <Link
        to={to}
        aria-label={label}
        title={label}
        className={`${iconButtonClass} ${toneClasses.neutral}`}
      >
        <ViewIcon />
      </Link>
    );
  }
  return (
    <IconButton label={label} onClick={onClick}>
      <ViewIcon />
    </IconButton>
  );
}

export const EditIcon = makeIcon(FiEdit);
export const DeleteIcon = makeIcon(FiTrash2);
export const AddIcon = makeIcon(FiPlus);
export const CloseIcon = makeIcon(FiX);
export const MenuIcon = makeIcon(FiMenu, 'h-5 w-5');
export const SearchIcon = makeIcon(FiSearch);
export const SaveIcon = makeIcon(FaSave);
export const RefreshIcon = makeIcon(FiRefreshCw);
export const PrintIcon = makeIcon(FaPrint);
export const PreviousIcon = makeIcon(FaChevronLeft);
export const NextIcon = makeIcon(FaChevronRight);
export const LogoutIcon = makeIcon(FiLogOut);

export const DashboardIcon = makeIcon(FiGrid, 'h-5 w-5');
export const ClinicIcon = makeIcon(FiHome, 'h-5 w-5');
export const UsersIcon = makeIcon(FiUsers, 'h-5 w-5');
export const PatientIcon = makeIcon(FiUser, 'h-5 w-5');
export const AppointmentIcon = makeIcon(FiCalendar, 'h-5 w-5');
export const ClinicalIcon = makeIcon(FaNotesMedical, 'h-5 w-5');
export const SettingsIcon = makeIcon(FiSettings, 'h-5 w-5');
export const LockIcon = makeIcon(FiLock, 'h-5 w-5');
export const BranchIcon = makeIcon(FaCodeBranch, 'h-5 w-5');
export const ActiveIcon = makeIcon(FaCheckCircle, 'h-5 w-5');
export const DoctorIcon = makeIcon(FaStethoscope, 'h-5 w-5');
export const AdminIcon = makeIcon(FaUserTie, 'h-5 w-5');
export const BuildingIcon = makeIcon(FaBuilding, 'h-5 w-5');

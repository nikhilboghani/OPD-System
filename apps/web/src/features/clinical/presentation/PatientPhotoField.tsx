import { ChangeEvent } from 'react';
import { FaCamera, FaTrash } from 'react-icons/fa';

type PatientPhotoFieldProps = {
  value?: string;
  initials: string;
  name: string;
  onChange: (value: string | undefined) => void;
  onError: (message: string) => void;
};

const maxPhotoSize = 1024 * 1024;

export const PatientPhotoField = ({
  value,
  initials,
  name,
  onChange,
  onError,
}: PatientPhotoFieldProps) => {
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      onError('Please select an image file');
      return;
    }

    if (file.size > maxPhotoSize) {
      onError('Photo must be 1 MB or smaller');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onChange(typeof reader.result === 'string' ? reader.result : undefined);
    };
    reader.onerror = () => onError('Unable to read selected photo');
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-[3.5rem_1fr] items-center gap-3 rounded-md bg-slate-50 p-2 sm:p-3 sm:grid-cols-[4rem_1fr]">
      <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-base font-semibold text-brand-800 ring-1 ring-slate-200 sm:h-16 sm:w-16 sm:text-lg">
        {value ? <img alt={name} className="h-full w-full object-cover" src={value} /> : initials}
      </div>
      <div className="min-w-0 flex-1 flex flex-wrap items-center justify-between gap-1">
        <p className="text-sm font-semibold text-slate-800">Patient Photo</p>
        <div className="flex items-center gap-2">
          <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-brand-700 ring-1 ring-slate-200 hover:bg-brand-50 focus-within:ring-2 focus-within:ring-brand-600">
            <FaCamera className="h-3.5 w-3.5" aria-hidden="true" />
            Upload
            <input accept="image/*" className="sr-only" onChange={handleFileChange} type="file" />
          </label>
          {value ? (
            <button
              aria-label="Remove patient photo"
              className="grid size-11 shrink-0 place-items-center rounded-md bg-white text-rose-700 ring-1 ring-slate-200 hover:bg-rose-50"
              onClick={() => onChange('')}
              title="Remove photo"
              type="button"
            >
              <FaTrash className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

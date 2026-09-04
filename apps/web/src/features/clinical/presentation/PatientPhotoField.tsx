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

export const PatientPhotoField = ({ value, initials, name, onChange, onError }: PatientPhotoFieldProps) => {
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
    <div className="flex items-center gap-3 rounded-md bg-slate-50 p-3">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-lg font-semibold text-teal-800 ring-1 ring-slate-200">
        {value ? <img alt={name} className="h-full w-full object-cover" src={value} /> : initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800">Patient Photo</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-teal-700 ring-1 ring-slate-200 hover:bg-teal-50">
            <FaCamera className="h-3.5 w-3.5" aria-hidden="true" />
            Upload
            <input accept="image/*" className="sr-only" onChange={handleFileChange} type="file" />
          </label>
          {value ? (
            <button className="inline-flex h-8 items-center gap-2 rounded-md bg-white px-3 text-sm font-semibold text-rose-700 ring-1 ring-slate-200 hover:bg-rose-50" onClick={() => onChange('')} type="button">
              <FaTrash className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

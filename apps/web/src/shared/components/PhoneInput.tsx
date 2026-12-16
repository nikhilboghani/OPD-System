import { SearchSelect } from '@/shared/components/SearchSelect';
import { useState } from 'react';
const countryCodes = ['+91', '+1', '+44', '+61', '+971'];
const maxMobileDigits = 10;

type PhoneInputProps = {
  value: string;
  label?: string;
  required?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
};

const splitPhone = (value: string) => {
  const trimmed = value.trim();
  const matchedCountryCode = countryCodes.find((code) => trimmed.startsWith(code));

  if (!matchedCountryCode) {
    return {
      countryCode: '+91',
      number: trimmed.replace(/\D/g, '').slice(0, maxMobileDigits),
    };
  }

  return {
    countryCode: matchedCountryCode,
    number: trimmed.slice(matchedCountryCode.length).replace(/\D/g, '').slice(0, maxMobileDigits),
  };
};

export const PhoneInput = ({
  value,
  label = 'Mobile',
  required = false,
  placeholder = 'Phone number',
  onChange,
}: PhoneInputProps) => {
  const [preferredCode, setPreferredCode] = useState('+91');
  const { countryCode, number } = value
    ? splitPhone(value)
    : { countryCode: preferredCode, number: '' };

  const update = (nextCountryCode: string, nextNumber: string) => {
    setPreferredCode(nextCountryCode);
    const cleanNumber = nextNumber.replace(/\D/g, '').slice(0, maxMobileDigits);
    onChange(cleanNumber ? `${nextCountryCode} ${cleanNumber}` : '');
  };

  return (
    <div className="flex min-w-0">
      <SearchSelect
        label={label + ' country code'}
        value={countryCode}
        onChange={(nextValue) => update(nextValue, number)}
        options={countryCodes.map((code) => ({ value: code, label: code }))}
        className="w-24 shrink-0 rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-2"
      />
      <input
        className="w-0 min-w-0 flex-1 rounded-r-md border border-slate-300 px-3 py-2"
        aria-label={label}
        inputMode="tel"
        maxLength={maxMobileDigits}
        minLength={6}
        pattern="[0-9]{6,10}"
        placeholder={placeholder}
        value={number}
        onChange={(event) => update(countryCode, event.target.value)}
        required={required}
      />
    </div>
  );
};

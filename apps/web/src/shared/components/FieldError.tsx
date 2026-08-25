type FieldErrorProps = {
  message?: string;
};

export const FieldError = ({ message }: FieldErrorProps) =>
  message ? <p className="mt-1 text-xs font-medium text-rose-600">{message}</p> : null;

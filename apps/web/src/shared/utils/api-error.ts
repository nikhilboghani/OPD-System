import axios from 'axios';

import type { ApiErrorResponse } from '@proctology-opd/shared';

type ValidationDetails = {
  formErrors?: string[];
  fieldErrors?: Record<string, string[]>;
};

const firstValidationMessage = (details?: ValidationDetails) => {
  const fieldMessage = Object.values(details?.fieldErrors ?? {})
    .flat()
    .find(Boolean);

  return fieldMessage ?? details?.formErrors?.find(Boolean);
};

export const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (axios.isAxiosError<ApiErrorResponse<ValidationDetails>>(error)) {
    const response = error.response?.data;
    return firstValidationMessage(response?.details) ?? response?.message ?? fallback;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

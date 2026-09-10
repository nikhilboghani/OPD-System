import axios from 'axios';

import type { ApiErrorResponse } from '@proctology-opd/shared';

type ValidationDetails = {
  formErrors?: unknown;
  fieldErrors?: Record<string, unknown>;
};

const stringMessages = (value: unknown): string[] => {
  if (typeof value === 'string') {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(stringMessages);
  }

  if (value && typeof value === 'object') {
    return Object.values(value).flatMap(stringMessages);
  }

  return [];
};

const firstValidationMessage = (details?: ValidationDetails) => {
  const fieldMessage = stringMessages(details?.fieldErrors).find(Boolean);

  return fieldMessage ?? stringMessages(details?.formErrors).find(Boolean);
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

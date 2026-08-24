import type { Response } from 'express';

export type ApiSuccessResponse<TData> = {
  success: true;
  message: string;
  data: TData;
};

export type ApiErrorResponse<TDetails = unknown> = {
  success: false;
  message: string;
  code: string;
  details?: TDetails;
};

export const sendSuccess = <TData>(
  res: Response,
  statusCode: number,
  message: string,
  data: TData,
) =>
  res.status(statusCode).json({ success: true, message, data } satisfies ApiSuccessResponse<TData>);

export const sendError = <TDetails>(
  res: Response,
  statusCode: number,
  message: string,
  code: string,
  details?: TDetails,
) => {
  const body: ApiErrorResponse<TDetails> = { success: false, message, code };

  if (details !== undefined) {
    body.details = details;
  }

  return res.status(statusCode).json(body);
};

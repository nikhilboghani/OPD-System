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

export type ApiResponse<TData, TDetails = unknown> =
  ApiSuccessResponse<TData> | ApiErrorResponse<TDetails>;

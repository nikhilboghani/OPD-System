export type RequestConfig = {
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

export interface HttpClient {
  get<TResponse>(url: string, config?: RequestConfig): Promise<TResponse>;
  post<TResponse, TBody>(url: string, body: TBody, config?: RequestConfig): Promise<TResponse>;
  put<TResponse, TBody>(url: string, body: TBody, config?: RequestConfig): Promise<TResponse>;
  delete<TResponse>(url: string, config?: RequestConfig): Promise<TResponse>;
}

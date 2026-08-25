import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';

import { appConfig } from '@/app/config/env';
import type { HttpClient, RequestConfig } from '@/infrastructure/http/http.types';

const toAxiosConfig = (config?: RequestConfig): AxiosRequestConfig | undefined => config;

export const axiosInstance = axios.create({
  baseURL: appConfig.apiBaseUrl,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

export class AxiosHttpClient implements HttpClient {
  constructor(private readonly client: AxiosInstance) {}

  async get<TResponse>(url: string, config?: RequestConfig): Promise<TResponse> {
    const response = await this.client.get<TResponse>(url, toAxiosConfig(config));
    return response.data;
  }

  async post<TResponse, TBody>(
    url: string,
    body: TBody,
    config?: RequestConfig,
  ): Promise<TResponse> {
    const response = await this.client.post<TResponse>(url, body, toAxiosConfig(config));
    return response.data;
  }

  async put<TResponse, TBody>(
    url: string,
    body: TBody,
    config?: RequestConfig,
  ): Promise<TResponse> {
    const response = await this.client.put<TResponse>(url, body, toAxiosConfig(config));
    return response.data;
  }

  async delete<TResponse>(url: string, config?: RequestConfig): Promise<TResponse> {
    const response = await this.client.delete<TResponse>(url, toAxiosConfig(config));
    return response.data;
  }
}

export const httpClient = new AxiosHttpClient(axiosInstance);

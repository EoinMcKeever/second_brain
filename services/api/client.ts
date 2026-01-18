/**
 * API Client Stub
 * Placeholder for future backend API communication
 */
import type { ApiConfig, ApiResponse } from '@/types/api';
import { apiConfig } from './config';

export class ApiClientError extends Error {
  code: string;
  status?: number;
  details?: Record<string, any>;

  constructor(code: string, message: string, status?: number, details?: Record<string, any>) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
    this.name = 'ApiClientError';
  }
}

class ApiClient {
  private config: ApiConfig;

  constructor(config: ApiConfig) {
    this.config = config;
  }

  setAuthHandlers(): void {
    // No-op: Backend not yet implemented
  }

  async get<T>(_endpoint: string): Promise<ApiResponse<T>> {
    throw new ApiClientError('NOT_IMPLEMENTED', 'Backend API not yet available');
  }

  async post<T>(_endpoint: string, _data?: any): Promise<ApiResponse<T>> {
    throw new ApiClientError('NOT_IMPLEMENTED', 'Backend API not yet available');
  }

  async put<T>(_endpoint: string, _data?: any): Promise<ApiResponse<T>> {
    throw new ApiClientError('NOT_IMPLEMENTED', 'Backend API not yet available');
  }

  async patch<T>(_endpoint: string, _data?: any): Promise<ApiResponse<T>> {
    throw new ApiClientError('NOT_IMPLEMENTED', 'Backend API not yet available');
  }

  async delete<T>(_endpoint: string): Promise<ApiResponse<T>> {
    throw new ApiClientError('NOT_IMPLEMENTED', 'Backend API not yet available');
  }
}

export const apiClient = new ApiClient(apiConfig);

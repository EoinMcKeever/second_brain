/**
 * API Client for backend communication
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
  private authToken: string | null = null;

  constructor(config: ApiConfig) {
    this.config = config;
  }

  setAuthToken(token: string | null): void {
    this.authToken = token;
  }

  setAuthHandlers(): void {
    // No-op for now - can be extended for token refresh handling
  }

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.authToken) {
      headers['Authorization'] = `Bearer ${this.authToken}`;
    }
    return headers;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    data?: any
  ): Promise<ApiResponse<T>> {
    const url = `${this.config.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method,
        headers: this.getHeaders(),
        body: data ? JSON.stringify(data) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorData: any = {};
        try {
          errorData = await response.json();
        } catch {
          // Response might not be JSON
        }

        throw new ApiClientError(
          errorData.code || 'REQUEST_FAILED',
          errorData.message || errorData.detail || `Request failed with status ${response.status}`,
          response.status,
          errorData.details
        );
      }

      const responseData = await response.json();
      return {
        success: true,
        data: responseData,
      };
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof ApiClientError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new ApiClientError('TIMEOUT', 'Request timed out');
        }
        throw new ApiClientError('NETWORK_ERROR', error.message);
      }

      throw new ApiClientError('UNKNOWN_ERROR', 'An unknown error occurred');
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('GET', endpoint);
  }

  async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>('POST', endpoint, data);
  }

  async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', endpoint, data);
  }

  async patch<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', endpoint, data);
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', endpoint);
  }
}

export const apiClient = new ApiClient(apiConfig);

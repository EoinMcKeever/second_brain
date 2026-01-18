/**
 * API-related types for backend communication
 */

// API configuration
export interface ApiConfig {
  baseUrl: string;
  timeout: number;
  retryAttempts: number;
}

// Authentication tokens
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

// User profile
export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

// Authentication state
export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  tokens: AuthTokens | null;
}

// Generic API response wrapper
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: ApiMeta;
}

// API error structure
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, any>;
}

// API pagination/meta info
export interface ApiMeta {
  page?: number;
  pageSize?: number;
  total?: number;
  hasMore?: boolean;
}

// Sync-specific API types

// Response from pulling changes from server
export interface SyncPullResponse<T> {
  items: T[];
  serverTimestamp: string;
  hasMore: boolean;
}

// Request to push local changes to server
export interface SyncPushRequest<T> {
  changes: Array<{
    operation: 'create' | 'update' | 'delete';
    entityId: string;
    data: T;
    localVersion: number;
  }>;
  lastSyncedAt: string | null;
}

// Response from pushing changes to server
export interface SyncPushResponse {
  accepted: string[];  // Entity IDs that were accepted
  rejected: Array<{
    entityId: string;
    reason: 'conflict' | 'validation' | 'not_found';
    serverData?: any;
  }>;
  serverTimestamp: string;
}

// Login request
export interface LoginRequest {
  email: string;
  password: string;
}

// Register request
export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

// Auth response (login/register)
export interface AuthResponse {
  user: User;
  tokens: AuthTokens;
}

// Token refresh request
export interface RefreshTokenRequest {
  refreshToken: string;
}

// Token refresh response
export interface RefreshTokenResponse {
  tokens: AuthTokens;
}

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

// ==================== SCHEDULE OPTIMIZATION ====================

// Inline task data for optimization request
export interface OptimizeTaskData {
  id: string;
  title: string;
  duration_minutes: number;
  priority: number;
  task_type: string;
  due_date: string | null;
  location_id: string | null;
  time_of_day_preference: string;
  is_flexible: boolean;
  must_start_after: string | null;  // HH:MM
  must_end_before: string | null;   // HH:MM
  can_be_split: boolean;
  min_session_minutes: number | null;
  frequency_type: string;
  frequency_count: number;
}

// Inline event data for optimization request
export interface OptimizeEventData {
  id: string;
  title: string;
  starts_at: string;  // ISO datetime
  ends_at: string;    // ISO datetime
}

// Inline location data for optimization request
export interface OptimizeLocationData {
  id: string;
  name: string;
  is_default: boolean;
}

// Inline travel time data for optimization request
export interface OptimizeTravelTimeData {
  from_location_id: string;
  to_location_id: string;
  travel_minutes: number;
}

// User settings for optimization
export interface OptimizeUserSettings {
  // Sleep schedule (HH:MM format)
  sleep_weekday_start: string;
  sleep_weekday_end: string;
  sleep_weekend_start: string;
  sleep_weekend_end: string;
  // Routines
  morning_routine_minutes: number;
  evening_routine_minutes: number;
  // Constraints
  max_outings_per_day: number;
  travel_default_minutes: number;
  max_deep_work_minutes_per_day: number;
  // Optimization weights
  stability_weight: number;
  w_unscheduled: number;
  w_deadline_late: number;
  w_priority_bonus: number;
  w_outing_used: number;
  w_preference_violation: number;
}

// Request body for inline optimization
export interface OptimizeScheduleRequest {
  week_start: string;  // ISO datetime (Monday)
  tasks: OptimizeTaskData[];
  events: OptimizeEventData[];
  locations: OptimizeLocationData[];
  travel_times: OptimizeTravelTimeData[];
  settings: OptimizeUserSettings;
}

// Scheduled item in optimization response
export interface OptimizeScheduledItem {
  task_id: string;
  routine_id: string | null;
  scheduled_start: string;  // ISO datetime
  scheduled_end: string;    // ISO datetime
  location_id: string | null;
  is_locked: boolean;
}

// Constraint violation in optimization response
export interface OptimizeConstraintViolation {
  rule_id: string;
  rule_name: string;
  severity: 'warning' | 'error';
  message: string;
  affected_task_ids: string[];
}

// Response from inline optimization
export interface OptimizeScheduleResponse {
  id: string;
  generated_at: string;  // ISO datetime
  status: 'optimal' | 'feasible' | 'infeasible' | 'error';
  scheduled_items: OptimizeScheduledItem[];
  unscheduled_tasks: string[];
  constraint_violations: OptimizeConstraintViolation[];
  optimization_time_ms: number;
}

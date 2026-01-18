/**
 * API configuration
 */
import Constants from 'expo-constants';
import type { ApiConfig } from '@/types/api';

const getApiBaseUrl = (): string => {
  // Check for environment variable first
  const envUrl = Constants.expoConfig?.extra?.apiUrl;
  if (envUrl) {
    return envUrl;
  }

  // For development, use localhost
  if (__DEV__) {
    // Use your local machine's IP for physical device testing
    // or localhost for simulators
    return 'http://localhost:8000/api/v1';
  }

  // Production URL
  return 'https://api.secondbrain.app/v1';
};

export const apiConfig: ApiConfig = {
  baseUrl: getApiBaseUrl(),
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
};

// API endpoints
export const API_ENDPOINTS = {
  // Auth
  AUTH_LOGIN: '/auth/login',
  AUTH_REGISTER: '/auth/register',
  AUTH_REFRESH: '/auth/refresh',
  AUTH_LOGOUT: '/auth/logout',

  // Entities
  SECTIONS: '/sections',
  GOALS: '/goals',
  TASKS: '/tasks',
  NOTES: '/notes',
  EVENTS: '/events',
  DECKS: '/decks',
  CARDS: '/cards',
  NEWS_TOPICS: '/news-topics',
  TASK_DEPENDENCIES: '/task-dependencies',

  // Sync
  SYNC_PULL: (entity: string) => `/${entity}/sync/pull`,
  SYNC_PUSH: (entity: string) => `/${entity}/sync/push`,

  // AI Features
  AI_CALENDAR_OPTIMIZE: '/ai/calendar/optimize',
  AI_GOALS_PLAN: '/ai/goals/plan',
  AI_NEWS_GENERATE: '/ai/news/generate',
  AI_FLASHCARDS_GENERATE: '/ai/flashcards/generate',
} as const;

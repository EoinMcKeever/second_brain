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

  // For development
  if (__DEV__) {
    // IMPORTANT: For physical device testing, replace with your machine's LAN IP.
    // Find your IP:
    //   - Mac: ipconfig getifaddr en0
    //   - Linux: ip addr | grep "inet " | grep -v 127.0.0.1
    //   - Windows: ipconfig (look for IPv4 Address on your WiFi adapter)
    //
    // WSL2 users: Your iPhone cannot reach WSL2 directly. Options:
    //   1. Run backend on Windows directly (recommended)
    //   2. Use Windows IP + port forwarding: netsh interface portproxy add v4tov4 listenport=8000 listenaddress=0.0.0.0 connectport=8000 connectaddress=<WSL_IP>
    //   3. Use ngrok: ngrok http 8000
    //
    // Make sure backend is running with: uvicorn app.main:app --reload --host 0.0.0.0
    const LAN_IP = '192.168.1.XXX'; // <-- CHANGE THIS to your LAN IP
    return `http://${LAN_IP}:8000/api/v1`;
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
  LOCATIONS: '/locations',

  // Sync
  SYNC_PULL: (entity: string) => `/${entity}/sync/pull`,
  SYNC_PUSH: (entity: string) => `/${entity}/sync/push`,

  // Schedule Optimization
  PLANNER_SOLVE_INLINE: '/planner/solve-inline',

  // AI Features (legacy)
  AI_CALENDAR_OPTIMIZE: '/ai/calendar/optimize',
  AI_GOALS_PLAN: '/ai/goals/plan',
  AI_NEWS_GENERATE: '/ai/news/generate',
  AI_FLASHCARDS_GENERATE: '/ai/flashcards/generate',
} as const;

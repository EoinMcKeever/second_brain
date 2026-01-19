/**
 * Global app store for initialization and app-wide state
 * Simplified for frontend-only mode with stubs for future backend integration
 */
import { create } from 'zustand';
import { db } from '@/services/database/db';
import { authService } from '@/services/api/auth';
import { networkMonitor } from '@/services/sync/networkMonitor';
import { syncService } from '@/services/sync/syncService';
import type { User, LoginRequest, RegisterRequest } from '@/types/api';
import type { NetworkState, SyncServiceStatus } from '@/types/sync';

interface AppStore {
  // Initialization
  isInitialized: boolean;
  initError: string | null;

  // Auth state (stub for future backend)
  isAuthenticated: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string | null;

  // Network state
  isOnline: boolean;
  isWifi: boolean;

  // Sync state (stub for future backend)
  isSyncing: boolean;
  lastSyncedAt: string | null;
  pendingChangesCount: number;
  syncError: string | null;

  // Actions
  initApp: () => Promise<void>;
  login: (credentials: LoginRequest) => Promise<{ success: boolean; error?: string }>;
  register: (data: RegisterRequest) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshNetworkState: () => Promise<void>;
}

export const useAppStore = create<AppStore>((set, get) => ({
  // Initial state
  isInitialized: false,
  initError: null,

  isAuthenticated: false,
  user: null,
  authLoading: false,
  authError: null,

  isOnline: true,
  isWifi: false,

  isSyncing: false,
  lastSyncedAt: null,
  pendingChangesCount: 0,
  syncError: null,

  // Initialize the app
  initApp: async () => {
    try {
      // Initialize database (essential)
      await db.init();

      // Initialize auth service (stub)
      await authService.init();
      const authState = authService.getState();
      set({
        isAuthenticated: authState.isAuthenticated,
        user: authState.user,
      });

      // Initialize network monitor
      await networkMonitor.init();
      const networkState = networkMonitor.getState();
      set({
        isOnline: networkState.isOnline,
        isWifi: networkState.isWifi,
      });

      // Subscribe to network changes
      networkMonitor.subscribe((state: NetworkState) => {
        set({
          isOnline: state.isOnline,
          isWifi: state.isWifi,
        });
      });

      // Initialize sync service (stub)
      await syncService.init();

      set({ isInitialized: true, initError: null });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'App initialization failed';
      console.error('App initialization error:', error);
      set({ initError: message, isInitialized: true });
    }
  },

  // Login (stub for future backend)
  login: async (credentials: LoginRequest) => {
    set({ authLoading: true, authError: null });
    const result = await authService.login(credentials);
    set({ authLoading: false, authError: result.error || null });
    return result;
  },

  // Register (stub for future backend)
  register: async (data: RegisterRequest) => {
    set({ authLoading: true, authError: null });
    const result = await authService.register(data);
    set({ authLoading: false, authError: result.error || null });
    return result;
  },

  // Logout
  logout: async () => {
    await authService.logout();
    set({
      isAuthenticated: false,
      user: null,
      authError: null,
    });
  },

  // Refresh network state
  refreshNetworkState: async () => {
    const state = await networkMonitor.refresh();
    set({
      isOnline: state.isOnline,
      isWifi: state.isWifi,
    });
  },
}));

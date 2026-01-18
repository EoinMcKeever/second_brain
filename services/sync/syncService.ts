/**
 * Sync Service Stub
 * Placeholder for future backend sync integration
 * Currently returns no-op implementations
 */
import type { SyncServiceStatus } from '@/types/sync';

type SyncListener = (status: SyncServiceStatus) => void;

class SyncService {
  private status: SyncServiceStatus = {
    isSyncing: false,
    lastSyncedAt: null,
    pendingChangesCount: 0,
    hasConflicts: false,
    lastError: null,
  };
  private listeners: Set<SyncListener> = new Set();

  async init(): Promise<void> {
    // No-op: Backend sync not yet implemented
  }

  getStatus(): SyncServiceStatus {
    return { ...this.status };
  }

  subscribe(listener: SyncListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async sync(): Promise<boolean> {
    // No-op: Backend sync not yet implemented
    return true;
  }

  async refreshStatus(): Promise<void> {
    // No-op
  }

  startAutoSync(_intervalMinutes: number): void {
    // No-op: Backend sync not yet implemented
  }

  stopAutoSync(): void {
    // No-op
  }
}

export const syncService = new SyncService();

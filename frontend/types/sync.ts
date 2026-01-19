/**
 * Sync-related types for offline-first architecture
 */

// Sync status for each entity
export type SyncStatus = 'synced' | 'pending_sync' | 'conflict' | 'error';

// Entity types that can be synced
export type EntityType =
  | 'section'
  | 'goal'
  | 'task'
  | 'note'
  | 'event'
  | 'deck'
  | 'card'
  | 'newsTopic'
  | 'taskDependency';

// Base sync metadata to add to all syncable entities
export interface SyncMetadata {
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  serverVersion: number | null;
  localVersion: number;
}

// Syncable entity wrapper - adds sync metadata to any entity type
export type Syncable<T> = T & SyncMetadata;

// Pending change tracking for offline operations
export interface PendingChange {
  id: string;
  entityType: EntityType;
  entityId: string;
  operation: 'create' | 'update' | 'delete';
  data: any;
  createdAt: string;
  retryCount: number;
  lastError: string | null;
}

// Conflict information when local and server data diverge
export interface ConflictInfo {
  entityType: EntityType;
  entityId: string;
  localData: any;
  serverData: any;
  localVersion: number;
  serverVersion: number;
  conflictedAt: string;
}

// Resolution strategy for conflicts
export type ConflictResolution = 'keep_local' | 'keep_server' | 'merge';

// Sync service status
export interface SyncServiceStatus {
  isSyncing: boolean;
  lastSyncedAt: string | null;
  pendingChangesCount: number;
  hasConflicts: boolean;
  lastError: string | null;
}

// Network state
export interface NetworkState {
  isOnline: boolean;
  isWifi: boolean;
}

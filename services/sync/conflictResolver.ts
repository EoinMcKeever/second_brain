/**
 * Conflict Resolver Stub
 * Placeholder for future backend sync integration
 * Will handle sync conflicts when backend is connected
 */
import type { ConflictInfo } from '@/types/sync';

class ConflictResolver {
  async hasUnresolvedConflicts(): Promise<boolean> {
    return false;
  }

  async getUnresolvedConflicts(): Promise<ConflictInfo[]> {
    return [];
  }

  async resolveConflict(
    _conflictId: string,
    _resolution: 'keep_local' | 'keep_server' | 'merge'
  ): Promise<void> {
    // No-op: Backend sync not yet implemented
  }

  async autoResolveLastWriteWins(): Promise<void> {
    // No-op: Backend sync not yet implemented
  }
}

export const conflictResolver = new ConflictResolver();

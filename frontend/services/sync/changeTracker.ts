/**
 * Change Tracker Stub
 * Placeholder for future backend sync integration
 * Will track local changes for sync when backend is connected
 */

class ChangeTracker {
  async getPendingCount(): Promise<number> {
    return 0;
  }

  async trackCreate(_entityType: string, _entityId: string, _data: any): Promise<void> {
    // No-op: Backend sync not yet implemented
  }

  async trackUpdate(_entityType: string, _entityId: string, _data: any): Promise<void> {
    // No-op: Backend sync not yet implemented
  }

  async trackDelete(_entityType: string, _entityId: string): Promise<void> {
    // No-op: Backend sync not yet implemented
  }

  async getPendingChanges(): Promise<any[]> {
    return [];
  }

  async clearChange(_id: string): Promise<void> {
    // No-op
  }

  async clearAllChanges(): Promise<void> {
    // No-op
  }
}

export const changeTracker = new ChangeTracker();

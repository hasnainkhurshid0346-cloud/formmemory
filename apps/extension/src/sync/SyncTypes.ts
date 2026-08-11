/**
 * Sync-related types shared across the sync module.
 */

export type SyncEntityType = 'profile' | 'profile_field';

export type SyncOperation = 'insert' | 'update' | 'delete';

export interface SyncQueueEntry {
  id: string;
  operation: SyncOperation;
  entityType: SyncEntityType;
  entityId: string;
  payload: Record<string, unknown>;
  retryCount: number;
  createdAt: number;
  lastAttemptAt: number | null;
  lastError: string | null;
}

export interface SyncStatus {
  isEnabled: boolean;
  isRunning: boolean;
  lastSyncedAt: number | null;
  pendingCount: number;
  lastError: string | null;
}
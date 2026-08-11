/**
 * Types related to cloud synchronization.
 *
 * Sync is designed to be:
 * - Optional (extension works fully offline)
 * - Secure (data is encrypted before leaving the device)
 * - Conflict-aware (never silently overwrites data)
 * - Device-aware (tracks which device made each change)
 */

import type { Timestamp, UUID } from './common.js';

// ────────────────────────────────────────────────────────────────
// DEVICE
// Represents a browser installation of FormMemory.
// ────────────────────────────────────────────────────────────────

export interface Device {
  id: UUID;
  userId: UUID;
  deviceName: string;
  browser: string;

  /**
   * A non-reversible fingerprint of this browser installation.
   * Used to identify this device without storing personally
   * identifiable device information.
   */
  deviceFingerprint: string;

  /** Whether this device has been revoked by the user */
  isRevoked: boolean;

  lastActiveAt: Timestamp;
  lastSyncedAt: Timestamp | null;
  createdAt: Timestamp;
  revokedAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// SYNC RECORD
// A log of sync operations.
// ────────────────────────────────────────────────────────────────

export type SyncOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export type SyncEntityType =
  | 'profile'
  | 'profile_field'
  | 'field_alias'
  | 'field_correction'
  | 'form_session'
  | 'domain_permission'
  | 'user_preferences';

export interface SyncRecord {
  id: UUID;
  userId: UUID;
  deviceId: UUID | null;
  entityType: SyncEntityType;
  entityId: UUID;
  operation: SyncOperation;

  /**
   * Monotonically increasing version number.
   * Devices use this to request only changes since their last sync.
   */
  syncVersion: number;

  syncedAt: Timestamp;
}

// ────────────────────────────────────────────────────────────────
// SYNC QUEUE
// Local queue of pending sync operations.
// ────────────────────────────────────────────────────────────────

export type SyncQueueStatus = 'pending' | 'syncing' | 'completed' | 'failed';

/**
 * A pending sync operation waiting to be sent to Supabase.
 * Stored locally until successfully synced.
 */
export interface SyncQueueItem {
  id: UUID;
  entityType: SyncEntityType;
  entityId: UUID;
  operation: SyncOperation;

  /**
   * The encrypted payload to send.
   * Values are encrypted before being queued.
   */
  encryptedPayload: string;

  status: SyncQueueStatus;
  attempts: number;
  lastAttemptAt: Timestamp | null;
  createdAt: Timestamp;
}

// ────────────────────────────────────────────────────────────────
// SYNC CONFLICT
// When two devices have conflicting changes.
// ────────────────────────────────────────────────────────────────

/**
 * Describes a conflict between local and remote data.
 * The user must resolve conflicts manually.
 */
export interface SyncConflict {
  entityType: SyncEntityType;
  entityId: UUID;

  /** The value on this device */
  localValue: string;
  localModifiedAt: Timestamp;

  /** The value from another device */
  remoteValue: string;
  remoteModifiedAt: Timestamp;

  /** The device that made the remote change */
  remoteDeviceId: UUID | null;
  remoteDeviceName: string | null;
}

// ────────────────────────────────────────────────────────────────
// SYNC STATUS
// Current state of the sync system.
// ────────────────────────────────────────────────────────────────

export type SyncStatus = 'idle' | 'syncing' | 'error' | 'offline' | 'disabled';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: Timestamp | null;
  pendingChanges: number;
  conflicts: SyncConflict[];
  errorMessage: string | null;
}
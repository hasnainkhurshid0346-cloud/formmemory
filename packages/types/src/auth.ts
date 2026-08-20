/**
 * Types related to authentication.
 *
 * FormMemory uses Supabase Auth for authentication.
 * These types represent the auth state as stored locally
 * in the extension.
 */

import type { UUID, Timestamp } from './common.js';

// ────────────────────────────────────────────────────────────────
// AUTH STATE
// The locally stored authentication state.
// ────────────────────────────────────────────────────────────────

/**
 * The current authentication state.
 * Stored in chrome.storage.local.
 */
export interface AuthState {
  isAuthenticated: boolean;
  userId: UUID | null;
  email: string | null;

  /**
   * Access token for Supabase API calls.
   * Expires every ~1 hour. Auto-refreshed by Supabase client.
   */
  accessToken: string | null;

  /**
   * Refresh token for getting new access tokens.
   * Long-lived. Stored securely.
   */
  refreshToken: string | null;

  accessTokenExpiresAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// AUDIT LOG
// Security-relevant actions recorded for transparency.
// ────────────────────────────────────────────────────────────────

/**
 * Types of actions recorded in the audit log.
 *
 * IMPORTANT: Audit logs record ACTIONS, not VALUES.
 * We record "Profile field updated: UNIVERSITY"
 * NOT "University changed from A to B"
 */
export type AuditAction =
  | 'LOGIN'
  | 'LOGOUT'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'EMAIL_VERIFIED'
  | 'PROFILE_CREATED'
  | 'PROFILE_UPDATED'
  | 'PROFILE_DELETED'
  | 'PROFILE_FIELD_CREATED'
  | 'PROFILE_FIELD_UPDATED'
  | 'PROFILE_FIELD_DELETED'
  | 'DATA_EXPORTED'
  | 'DATA_IMPORTED'
  | 'ACCOUNT_DELETED'
  | 'DEVICE_REGISTERED'
  | 'DEVICE_REVOKED'
  | 'SYNC_ENABLED'
  | 'SYNC_DISABLED'
  | 'PERMISSION_CHANGED';

/**
 * A single audit log entry.
 */
export interface AuditLog {
  id: UUID;
  userId: UUID;
  action: AuditAction;

  /**
   * Additional context.
   * NEVER contains raw field values.
   *
   * Good: { fieldType: 'UNIVERSITY' }
   * Bad:  { oldValue: 'Uni A', newValue: 'Uni B' }
   */
  metadata: Record<string, string | number | boolean>;

  ipAddress: string | null;
  createdAt: Timestamp;
}
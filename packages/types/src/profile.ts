/**
 * Types related to user profiles and stored information.
 *
 * A profile is a named collection of personal information.
 * Examples: "Personal", "University Applications", "Work"
 *
 * Profile data is kept strictly separate from learned data
 * (field aliases, corrections). Profile data = WHO YOU ARE.
 * Learned data = HOW WEBSITES LABEL THINGS.
 */

import type { CanonicalFieldType, Timestamp, UUID } from './common.js';

// ────────────────────────────────────────────────────────────────
// USER PROFILE
// ────────────────────────────────────────────────────────────────

/**
 * A named profile containing a user's personal information.
 *
 * Users can have multiple profiles for different contexts.
 * One profile is marked as the default (active) profile.
 */
export interface UserProfile {
  id: UUID;

  /**
   * The Supabase auth user ID.
   * Links this profile to an authenticated account.
   * Null for completely local (offline) profiles.
   */
  userId: UUID | null;

  /** Human-readable name for this profile */
  name: string;

  /** Optional description of when to use this profile */
  description: string | null;

  /** Whether this is the currently active/default profile */
  isDefault: boolean;

  /** All fields stored in this profile */
  fields: ProfileField[];

  createdAt: Timestamp;
  updatedAt: Timestamp;

  /** Soft delete timestamp. Null = not deleted. */
  deletedAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// PROFILE FIELD
// A single piece of stored information.
// ────────────────────────────────────────────────────────────────

/**
 * A single stored value in a user's profile.
 *
 * Example:
 *   canonicalField: 'EMAIL'
 *   value: 'john@example.com'
 *   label: 'Personal Email'
 *   isPreferred: true
 */
export interface ProfileField {
  id: UUID;
  profileId: UUID;
  userId: UUID | null;

  /** The canonical field type this value belongs to */
  canonicalField: CanonicalFieldType;

  /**
   * Human-readable label for this specific value.
   * Useful when there are multiple values of the same type.
   *
   * Examples:
   *   EMAIL → "Personal", "University", "Work"
   *   PHONE → "Mobile", "Work", "Home"
   *   ADDRESS → "Home", "University"
   */
  label: string | null;

  /**
   * The actual stored value.
   * In memory/local storage: plaintext
   * In Supabase: encrypted
   */
  value: string;

  /**
   * A non-reversible hash of the value for deduplication.
   * We can check if a value already exists without decrypting everything.
   */
  valueHash: string;

  /**
   * Whether this is the preferred value when multiple values
   * exist for the same canonical field type.
   */
  isPreferred: boolean;

  /**
   * Optional extra data for specific field types.
   * Example: For addresses, might store structured components.
   * Example: For graduation year, might store the full date.
   */
  metadata: Record<string, unknown>;

  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;

  /** When this field was last synced to Supabase */
  syncedAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// FIELD VALUE (simplified, for display/matching)
// ────────────────────────────────────────────────────────────────

/**
 * A simplified representation of a profile field value.
 * Used when we just need the value and its label,
 * without all the metadata.
 */
export interface ProfileFieldValue {
  profileFieldId: UUID;
  canonicalField: CanonicalFieldType;
  value: string;
  label: string | null;
  isPreferred: boolean;
}

// ────────────────────────────────────────────────────────────────
// DOMAIN PERMISSION
// ────────────────────────────────────────────────────────────────

/**
 * Controls what FormMemory is allowed to do on a specific domain.
 */
export type DomainPermissionLevel = 'allow' | 'ask' | 'block';

export interface DomainPermission {
  id: UUID;
  userId: UUID | null;
  domain: Domain;
  permission: DomainPermissionLevel;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// ────────────────────────────────────────────────────────────────
// USER PREFERENCES
// ────────────────────────────────────────────────────────────────

/**
 * The autofill mode controls how aggressively FormMemory fills forms.
 */
export type AutofillMode = 'manual' | 'suggest' | 'smart';

/**
 * All user-configurable preferences.
 */
export interface UserPreferences {
  /** How FormMemory fills forms */
  autofillMode: AutofillMode;

  /** Whether FormMemory watches for new information to learn */
  learningEnabled: boolean;

  /** Whether FormMemory saves form sessions for recovery */
  formRecoveryEnabled: boolean;

  /** How many hours before a form session expires */
  recoveryExpirationHours: number;

  /** Whether to sync with Supabase cloud */
  syncEnabled: boolean;

  /**
   * Safe Mode: all fills require approval.
   * No automatic filling, even at high confidence.
   */
  safeMode: boolean;

  /**
   * Whether AI semantic classification is enabled.
   * When enabled, unusual/ambiguous fields may be sent
   * to an AI API for classification. Only field metadata
   * is sent (labels, names) — never raw user data values.
   */
  aiEnabled: boolean;

  /** Whether the developer debug overlay is shown */
  debugMode: boolean;
}

// Re-export Domain for convenience
import type { Domain } from './common.js';
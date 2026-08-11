/**
 * Types related to form sessions and recovery.
 *
 * A form session is a snapshot of form data that allows
 * FormMemory to restore a form if the page reloads or
 * the browser crashes.
 *
 * Sessions are:
 * - Temporary (expire after configurable time, default 24 hours)
 * - Local-first (stored in IndexedDB)
 * - Safety-checked (never contain passwords, CVV, OTP)
 * - Encrypted (values encrypted before storage)
 */

import type { CanonicalFieldType, Domain, Timestamp, UUID } from './common.js';

// ────────────────────────────────────────────────────────────────
// FORM SESSION
// ────────────────────────────────────────────────────────────────

/**
 * A saved snapshot of a form session.
 * Created when a user fills a form, allowing recovery if
 * the page is lost.
 */
export interface FormSession {
  id: UUID;
  userId: UUID | null;

  /** The domain where this form was found */
  domain: Domain;

  /** The full URL where this form was found */
  url: string;

  /**
   * A fingerprint of the form structure.
   * Used to match this session to the correct form on the page.
   * Computed from field names, types, and counts.
   */
  formIdentifier: string;

  /** Snapshots of individual field values */
  fields: FormFieldSnapshot[];

  createdAt: Timestamp;
  updatedAt: Timestamp;

  /** When this session automatically expires */
  expiresAt: Timestamp;

  /** Whether this session has been restored */
  isRestored: boolean;

  /** Whether this session has been manually discarded */
  isDiscarded: boolean;
}

// ────────────────────────────────────────────────────────────────
// FORM FIELD SNAPSHOT
// A single field's saved value within a session.
// ────────────────────────────────────────────────────────────────

/**
 * A saved value for a single form field.
 *
 * The value must pass the Safety Engine before being stored.
 * Passwords, CVV, OTP, and other sensitive fields are never saved.
 */
export interface FormFieldSnapshot {
  id: UUID;
  sessionId: UUID;

  /** CSS selector to locate this field in the DOM */
  selector: string;

  /** What canonical field type this was classified as */
  canonicalField: CanonicalFieldType | null;

  /**
   * The saved field value.
   * Stored encrypted in both local IndexedDB and Supabase.
   */
  value: string;

  /**
   * Whether the Safety Engine approved storing this value.
   * This is always true for stored snapshots (unsafe values are never stored),
   * but the flag serves as a second verification during restoration.
   */
  isSafeToRestore: boolean;

  createdAt: Timestamp;
}

// ────────────────────────────────────────────────────────────────
// SESSION STATUS
// Summary of available sessions for a domain.
// ────────────────────────────────────────────────────────────────

/**
 * Summary of a recoverable session, shown in the recovery prompt.
 */
export interface SessionRecoveryInfo {
  sessionId: UUID;
  domain: Domain;
  url: string;
  fieldCount: number;
  createdAt: Timestamp;
  expiresAt: Timestamp;
  /** How long ago this was saved, for display */
  ageDescription: string;
}
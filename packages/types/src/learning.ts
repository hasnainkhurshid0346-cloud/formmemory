/**
 * Types related to the Learning Engine.
 *
 * The Learning Engine maintains two types of learned knowledge:
 *
 * 1. FieldAlias: "websites call this thing X, and it means Y"
 *    Example: "Academic Institution" → UNIVERSITY
 *
 * 2. FieldCorrection: "I told FormMemory it was wrong, here's the right answer"
 *    Example: "Student Number" was classified as STUDENT_ID (correct)
 *             but was being filled with NATIONAL_ID (wrong)
 *             → Correction: on this domain, "Student Number" = STUDENT_ID
 */

import type { CanonicalFieldType, Domain, Timestamp, UUID } from './common.js';

// ────────────────────────────────────────────────────────────────
// FIELD ALIAS
// Knowledge about how websites label form fields.
// ────────────────────────────────────────────────────────────────

/**
 * Where a field alias came from.
 *
 * 'builtin'  = shipped with FormMemory (built-in knowledge)
 * 'learned'  = FormMemory learned this by observing user behavior
 * 'user'     = user explicitly created or confirmed this mapping
 */
export type AliasSource = 'builtin' | 'learned' | 'user';

/**
 * A mapping from a field label to a canonical field type.
 *
 * This is the learned knowledge about how websites name things.
 * User-created aliases have higher priority than learned aliases,
 * which have higher priority than built-in aliases.
 */
export interface FieldAlias {
  id: UUID;
  userId: UUID | null;

  /**
   * The original alias text as seen on the website.
   * Example: "Academic Institution"
   */
  aliasText: string;

  /**
   * Normalized version for matching.
   * Lowercase, trimmed, punctuation removed.
   * Example: "academic institution"
   */
  normalizedText: string;

  /** What this alias maps to */
  canonicalField: CanonicalFieldType;

  /**
   * How confident we are in this mapping.
   * 1.0 for user-created mappings.
   * Lower for learned mappings.
   */
  confidence: number;

  /** Where this alias came from */
  source: AliasSource;

  /**
   * The domain where this alias was learned.
   * Null for global aliases (apply everywhere).
   * Domain-specific aliases take priority over global ones.
   */
  domain: Domain | null;

  /** How many times this alias has been used successfully */
  usageCount: number;

  createdAt: Timestamp;
  lastUsedAt: Timestamp;
  syncedAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// FIELD CORRECTION
// A user-made correction to FormMemory's classification.
// ────────────────────────────────────────────────────────────────

/**
 * When a user corrects FormMemory's classification,
 * we store the correction so we don't make the same mistake again.
 */
export interface FieldCorrection {
  id: UUID;
  userId: UUID | null;

  /** The alias/label that was misclassified */
  originalAlias: string;

  /** What FormMemory originally classified it as */
  originalClassification: CanonicalFieldType | 'UNKNOWN';

  /** What the user corrected it to */
  correctedField: CanonicalFieldType | 'CUSTOM_FIELD';

  /**
   * The domain where this correction was made.
   * Corrections are typically domain-specific.
   */
  domain: Domain | null;

  createdAt: Timestamp;
  syncedAt: Timestamp | null;
}

// ────────────────────────────────────────────────────────────────
// LEARNING EVENT
// An event emitted when the Learning Engine detects new information.
// ────────────────────────────────────────────────────────────────

/**
 * The type of learning event.
 */
export type LearningEventType =
  | 'new_value'       // New value for a known field type
  | 'new_alias'       // New way to label a known field
  | 'value_conflict'  // User entered a different value for an existing field
  | 'user_correction' // User explicitly corrected a classification;

/**
 * An event emitted when the Learning Engine detects something to learn.
 * The UI responds to these events by showing appropriate prompts.
 */
export interface LearningEvent {
  type: LearningEventType;

  /** The field where the learning event occurred */
  fieldDescriptorId: string;

  /** The canonical field type (if classified) */
  canonicalField: CanonicalFieldType | 'UNKNOWN';

  /** The new value entered by the user */
  newValue: string;

  /**
   * For 'value_conflict': the existing stored value
   * For other types: null
   */
  existingValue: string | null;

  /** Classification confidence */
  confidence: number;

  createdAt: Timestamp;
}
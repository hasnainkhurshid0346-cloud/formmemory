/**
 * Types related to the Matching Engine and Confidence Engine.
 *
 * After a field is classified, we need to:
 * 1. Find the best stored value (Matching Engine → FieldMatch)
 * 2. Decide how to present it (Confidence Engine → AutofillDecision)
 * 3. Explain our reasoning (AutofillExplanation → user trust)
 */

import type { CanonicalFieldType, Timestamp } from './common.js';
import type { ClassificationReason, FieldClassification } from './fields.js';
import type { ProfileFieldValue } from './profile.js';

// ────────────────────────────────────────────────────────────────
// FIELD MATCH
// The result of matching a classified field to stored profile data.
// ────────────────────────────────────────────────────────────────

/**
 * The result of the Matching Engine's work.
 *
 * Given a FieldClassification and a UserProfile,
 * the Matching Engine produces a FieldMatch.
 */
export interface FieldMatch {
  /** The field descriptor ID this match is for */
  fieldDescriptorId: string;

  /** The canonical field type we classified this as */
  canonicalField: CanonicalFieldType | 'UNKNOWN';

  /**
   * The selected value to fill.
   * Null if no matching value was found in the profile.
   */
  matchedValue: string | null;

  /**
   * Combined confidence score (classification confidence
   * adjusted by matching quality).
   * 0.0 to 1.0
   */
  confidence: number;

  /** All reasons contributing to this match */
  reasons: ClassificationReason[];

  /**
   * Where the matched value came from.
   * 'profile' = user's stored profile data
   * 'session' = current form session (recovery)
   * 'none' = no match found
   */
  source: 'profile' | 'session' | 'none';

  /**
   * Alternative values if multiple values exist for this field type.
   * Example: user has both personal and work email.
   */
  alternativeValues: ProfileFieldValue[];

  /** Full explanation for display and debugging */
  explanation: AutofillExplanation;

  /** The original classification, kept for reference */
  classification: FieldClassification;
}

// ────────────────────────────────────────────────────────────────
// CONFIDENCE LEVELS
// Named categories for confidence scores.
// ────────────────────────────────────────────────────────────────

export type ConfidenceLevel = 'very_high' | 'high' | 'medium' | 'low';

/**
 * Maps a numeric confidence score to a named level.
 * Thresholds are defined in ConfidenceConfig (not hardcoded here).
 */
export interface ConfidenceResult {
  score: number;
  level: ConfidenceLevel;
}

// ────────────────────────────────────────────────────────────────
// AUTOFILL DECISION
// What action should the Autofill Engine take?
// ────────────────────────────────────────────────────────────────

/**
 * The action the Autofill Engine should take for this field.
 *
 * 'autofill'  = fill immediately (high confidence + smart mode)
 * 'suggest'   = show inline suggestion, wait for user click
 * 'ask'       = show confirmation dialog before filling
 * 'skip'      = do nothing (low confidence or no match)
 */
export type AutofillAction = 'autofill' | 'suggest' | 'ask' | 'skip';

/**
 * The complete decision for a single field.
 * Produced by the Confidence Engine.
 */
export interface AutofillDecision {
  /** What the Autofill Engine should do */
  action: AutofillAction;

  /** The field match this decision is based on */
  fieldMatch: FieldMatch;

  /** The confidence level for this decision */
  confidenceLevel: ConfidenceLevel;

  /**
   * Whether user approval is required before filling.
   * True for 'ask' action, or whenever Safe Mode is enabled.
   */
  requiresUserApproval: boolean;

  /** Full explanation for display */
  explanation: AutofillExplanation;
}

// ────────────────────────────────────────────────────────────────
// AUTOFILL EXPLANATION
// The "Why did FormMemory fill this?" answer.
// ────────────────────────────────────────────────────────────────

/**
 * A human-readable explanation of why FormMemory made a decision.
 *
 * This serves three purposes:
 * 1. User trust: "I can see why it chose this value"
 * 2. Debugging: "I can see what went wrong"
 * 3. Learning: "I can correct it if it's wrong"
 */
export interface AutofillExplanation {
  /** The field's label as displayed on the page */
  fieldLabel: string;

  /** What FormMemory thinks this field is */
  canonicalFieldLabel: string;

  /** The value FormMemory selected */
  selectedValue: string | null;

  /** Human-readable classification reasons */
  classificationReasons: string[];

  /** Why this particular value was selected */
  selectionReason: string;

  /** The numeric confidence score */
  confidence: number;

  /** The named confidence level */
  confidenceLevel: ConfidenceLevel;
}

// ────────────────────────────────────────────────────────────────
// FORM ANALYSIS SUMMARY
// Overview of all fields detected on a page.
// ────────────────────────────────────────────────────────────────

/**
 * A summary of the analysis of all fields in a form.
 * Shown in the popup and the Form Intelligence Panel.
 */
export interface FormAnalysisSummary {
  /** Total fields detected */
  totalFields: number;

  /** Fields that can be filled with high confidence */
  fillableFields: number;

  /** Fields that need additional information */
  missingFields: number;

  /** Fields that need user review */
  reviewFields: number;

  /** Fields that were blocked by the Safety Engine */
  blockedFields: number;

  /** Detailed decisions for each field */
  decisions: AutofillDecision[];

  /** When this analysis was performed */
  analyzedAt: Timestamp;
}
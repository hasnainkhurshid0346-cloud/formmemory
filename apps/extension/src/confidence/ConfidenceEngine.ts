/**
 * ConfidenceEngine
 *
 * WHAT: Transforms a FieldClassification into an AutofillDecision.
 * WHY:  Classification tells us what a field is. The Confidence Engine
 *       decides what to do about it, based on the user's preferences.
 * HOW:
 *   1. Convert numeric confidence to a named level (very_high/high/medium/low)
 *   2. Look up the action in the ACTION_TABLE based on level + mode
 *   3. Apply Safe Mode downgrades if enabled
 *   4. Skip sensitive fields entirely (no matter what)
 *   5. Build the explanation
 *
 * NOTE ON MATCHING:
 * In Stage 7 we do not yet have a Matching Engine (Stage 9) or profile
 * storage (Stage 8). The ConfidenceEngine works entirely on classification
 * data — it decides "what would we do if we had a value to fill?"
 *
 * The `matchedValue` and `selectionReason` fields are stubs for now.
 * When Stage 9 lands, the Matching Engine will provide these before
 * the ConfidenceEngine runs, and the engine's structure will not change.
 */

import type {
  AutofillAction,
  AutofillDecision,
  ConfidenceLevel,
  FieldClassification,
  FieldDescriptor,
  UserPreferences,
} from '@formmemory/types';
import { buildExplanation } from './ExplanationBuilder';
import {
  ACTION_TABLE,
  CONFIDENCE_THRESHOLDS,
  SAFE_MODE_DOWNGRADES,
} from './ConfidenceConfig';

// ─── Engine Input ────────────────────────────────────────────────────────────

export interface ConfidenceEngineInput {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  preferences: Pick<UserPreferences, 'autofillMode' | 'safeMode'>;

  /**
   * Optional pre-computed match from the Matching Engine (Stage 9).
   * When absent, we treat the decision as "would fill if we had a value".
   */
  matchedValue?: string | null;
  selectionReason?: string;
}

// ─── Engine ──────────────────────────────────────────────────────────────────

export class ConfidenceEngine {
  /**
   * Produce a decision for a single field.
   */
  decide(input: ConfidenceEngineInput): AutofillDecision {
    const { descriptor, classification, preferences } = input;
    const matchedValue = input.matchedValue ?? null;
    const selectionReason = input.selectionReason ?? 'No stored value matched yet';

    const confidenceLevel = classifyConfidence(classification.confidence);

    // ── Sensitive fields short-circuit ──
    // Sensitive fields always skip, regardless of confidence or mode.
    if (classification.isSensitive) {
      return this.buildSkipDecision(
        descriptor,
        classification,
        confidenceLevel,
        matchedValue,
        'Skipped because the field is sensitive (password, CVV, OTP, etc.)'
      );
    }

    // ── Unknown fields skip ──
    if (classification.canonicalField === 'UNKNOWN') {
      return this.buildSkipDecision(
        descriptor,
        classification,
        confidenceLevel,
        matchedValue,
        'Skipped because the field could not be recognized'
      );
    }

    // ── Look up base action from table ──
    let action: AutofillAction = ACTION_TABLE[preferences.autofillMode][confidenceLevel];

    // ── Apply Safe Mode downgrades ──
    if (preferences.safeMode) {
      action = SAFE_MODE_DOWNGRADES[action];
    }

    // ── Build the decision ──
    return {
      action,
      fieldMatch: {
        fieldDescriptorId: descriptor.id,
        canonicalField: classification.canonicalField,
        matchedValue,
        confidence: classification.confidence,
        reasons: classification.reasons,
        source: matchedValue ? 'profile' : 'none',
        alternativeValues: [],
        explanation: buildExplanation({
          descriptor,
          classification,
          confidenceLevel,
          matchedValue,
          selectionReason,
        }),
        classification,
      },
      confidenceLevel,
      requiresUserApproval: action === 'ask' || action === 'suggest',
      explanation: buildExplanation({
        descriptor,
        classification,
        confidenceLevel,
        matchedValue,
        selectionReason,
      }),
    };
  }

  /**
   * Decide for a batch of classifications.
   */
  decideBatch(inputs: ConfidenceEngineInput[]): AutofillDecision[] {
    return inputs.map((input) => this.decide(input));
  }

  // ─── Internal helpers ────────────────────────────────────────────────────

  private buildSkipDecision(
    descriptor: FieldDescriptor,
    classification: FieldClassification,
    confidenceLevel: ConfidenceLevel,
    matchedValue: string | null,
    reason: string
  ): AutofillDecision {
    return {
      action: 'skip',
      fieldMatch: {
        fieldDescriptorId: descriptor.id,
        canonicalField: classification.canonicalField,
        matchedValue,
        confidence: classification.confidence,
        reasons: classification.reasons,
        source: 'none',
        alternativeValues: [],
        explanation: buildExplanation({
          descriptor,
          classification,
          confidenceLevel,
          matchedValue,
          selectionReason: reason,
        }),
        classification,
      },
      confidenceLevel,
      requiresUserApproval: false,
      explanation: buildExplanation({
        descriptor,
        classification,
        confidenceLevel,
        matchedValue,
        selectionReason: reason,
      }),
    };
  }
}

// ─── Confidence Level Classification ─────────────────────────────────────────

/**
 * Map a numeric confidence score (0.0 to 1.0) to a named level.
 */
export function classifyConfidence(score: number): ConfidenceLevel {
  if (score >= CONFIDENCE_THRESHOLDS.veryHigh) return 'very_high';
  if (score >= CONFIDENCE_THRESHOLDS.high) return 'high';
  if (score >= CONFIDENCE_THRESHOLDS.medium) return 'medium';
  return 'low';
}
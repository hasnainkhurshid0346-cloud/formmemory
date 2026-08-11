/**
 * ExplanationBuilder
 *
 * WHAT: Constructs AutofillExplanation objects for each field decision.
 * WHY:  Users, debugging, and the Learning Engine all need to understand
 *       WHY FormMemory made a particular choice. This builds that story
 *       in a consistent structured way.
 * HOW:  Takes the field, classification, and decision — produces a
 *       structured explanation with human-readable reasons.
 */

import type {
  AutofillExplanation,
  CanonicalFieldType,
  ConfidenceLevel,
  FieldClassification,
  FieldDescriptor,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';

// ─── Options ──────────────────────────────────────────────────────────────────

export interface ExplanationBuilderOptions {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  confidenceLevel: ConfidenceLevel;
  matchedValue: string | null;
  selectionReason: string;
}

// ─── Main Builder ────────────────────────────────────────────────────────────

/**
 * Build a complete explanation for a classification/decision.
 */
export function buildExplanation(options: ExplanationBuilderOptions): AutofillExplanation {
  const { descriptor, classification, confidenceLevel, matchedValue, selectionReason } = options;

  return {
    fieldLabel: extractDisplayLabel(descriptor),
    canonicalFieldLabel: formatCanonicalLabel(classification.canonicalField),
    selectedValue: matchedValue,
    classificationReasons: classification.reasons.map((r) => r.description),
    selectionReason,
    confidence: classification.confidence,
    confidenceLevel,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Extract the best display label for a field.
 * Prefer the actual label, fall back through aria/placeholder/name/id.
 */
function extractDisplayLabel(descriptor: FieldDescriptor): string {
  return (
    descriptor.label ??
    descriptor.ariaLabel ??
    descriptor.placeholder ??
    descriptor.htmlName ??
    descriptor.htmlId ??
    '(unnamed field)'
  );
}

/**
 * Convert a canonical field key into a human-readable label.
 * "UNIVERSITY" → "University"
 * "EMAIL" → "Email Address"
 * "UNKNOWN" → "Unknown"
 */
function formatCanonicalLabel(canonicalField: CanonicalFieldType | 'UNKNOWN'): string {
  if (canonicalField === 'UNKNOWN') return 'Unknown';
  return CANONICAL_FIELD_LABELS[canonicalField] ?? canonicalField;
}
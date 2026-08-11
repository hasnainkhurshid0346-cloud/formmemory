/**
 * ClassificationCombiner
 *
 * Combines signals from all classification levels into one final FieldClassification.
 *
 * PRIORITY MODEL:
 *   1. User corrections (Level 7 with reason 'user_correction')
 *      Override everything else. If the user said "this is X," it is X.
 *   2. Any signal with confidence >= 0.99 (autocomplete, type="email", etc.)
 *      Wins outright unless a user correction contradicts it.
 *   3. Accumulated signals per canonical field
 *      Sum the confidences per field, cap at 1.0, highest wins.
 *   4. Below MINIMUM_CONFIDENCE, return UNKNOWN.
 */

import type {
  CanonicalFieldType,
  ClassificationLevel,
  ClassificationReason,
  FieldClassification,
} from '@formmemory/types';

// ─── Signal Type ─────────────────────────────────────────────────────────────

export interface LevelSignal {
  level: ClassificationLevel;
  canonicalField: CanonicalFieldType | 'UNKNOWN';
  confidence: number;
  reason: ClassificationReason;
}

// ─── Combiner Options ────────────────────────────────────────────────────────

export interface CombinerOptions {
  fieldDescriptorId: string;
  isSensitive: boolean;
  signals: LevelSignal[];
}

// ─── Combination Rules ──────────────────────────────────────────────────────

const AUTHORITATIVE_THRESHOLD = 0.99;
const MINIMUM_CONFIDENCE = 0.40;
const MAX_ALTERNATIVES = 3;

// ─── Main Combiner ───────────────────────────────────────────────────────────

export function combineSignals(options: CombinerOptions): FieldClassification {
  const { fieldDescriptorId, isSensitive, signals } = options;

  const baseResult = buildBaseClassification(fieldDescriptorId, isSensitive);

  if (signals.length === 0) {
    return baseResult;
  }

  // ── Priority 1: User corrections are absolutely authoritative ──
  // A user correction is a Level 7 signal with reason type 'user_correction'.
  // If any exists, it wins outright.
  const userCorrection = signals.find(
    (s) => s.reason.type === 'user_correction' && s.canonicalField !== 'UNKNOWN'
  );
  if (userCorrection) {
    // Collect all reasons that led to this canonical field
    // (there may be multiple correction reasons if we had both domain and global)
    const correctionReasons = signals
      .filter(
        (s) =>
          s.canonicalField === userCorrection.canonicalField &&
          s.reason.type === 'user_correction'
      )
      .map((s) => s.reason);

    return {
      ...baseResult,
      canonicalField: userCorrection.canonicalField,
      confidence: userCorrection.confidence,
      reasons: correctionReasons,
      resolvedAtLevel: 7,
      alternatives: [],
    };
  }

  // ── Priority 2: Any authoritative signal (autocomplete, HTML type) ──
  const authoritative = signals.find((s) => s.confidence >= AUTHORITATIVE_THRESHOLD);
  if (authoritative && authoritative.canonicalField !== 'UNKNOWN') {
    return {
      ...baseResult,
      canonicalField: authoritative.canonicalField,
      confidence: authoritative.confidence,
      reasons: signals
        .filter((s) => s.canonicalField === authoritative.canonicalField)
        .map((s) => s.reason),
      resolvedAtLevel: authoritative.level,
      alternatives: [],
    };
  }

  // ── Priority 3: Group signals by canonical field and pick the winner ──
  const scoresByField = new Map<
    CanonicalFieldType,
    { total: number; signals: LevelSignal[] }
  >();

  for (const signal of signals) {
    if (signal.canonicalField === 'UNKNOWN') continue;

    const existing = scoresByField.get(signal.canonicalField);
    if (existing) {
      existing.total += signal.confidence;
      existing.signals.push(signal);
    } else {
      scoresByField.set(signal.canonicalField, {
        total: signal.confidence,
        signals: [signal],
      });
    }
  }

  if (scoresByField.size === 0) {
    return baseResult;
  }

  const ranked = Array.from(scoresByField.entries())
    .map(([field, data]) => ({
      canonicalField: field,
      confidence: Math.min(data.total, 1.0),
      signals: data.signals,
    }))
    .sort((a, b) => b.confidence - a.confidence);

  const winner = ranked[0]!;

  if (winner.confidence < MINIMUM_CONFIDENCE) {
    return {
      ...baseResult,
      alternatives: ranked.slice(0, MAX_ALTERNATIVES).map((r) => ({
        canonicalField: r.canonicalField,
        confidence: r.confidence,
      })),
    };
  }

  const alternatives = ranked
    .slice(1, MAX_ALTERNATIVES + 1)
    .map((r) => ({
      canonicalField: r.canonicalField,
      confidence: r.confidence,
    }));

  const winnerLevels = winner.signals.map((s) => s.level).sort((a, b) => a - b);
  const resolvedAtLevel = winnerLevels[0] ?? null;

  return {
    ...baseResult,
    canonicalField: winner.canonicalField,
    confidence: winner.confidence,
    reasons: winner.signals.map((s) => s.reason),
    resolvedAtLevel,
    alternatives,
  };
}

// ─── Base Classification ─────────────────────────────────────────────────────

function buildBaseClassification(
  fieldDescriptorId: string,
  isSensitive: boolean
): FieldClassification {
  return {
    fieldDescriptorId,
    canonicalField: 'UNKNOWN',
    confidence: 0,
    reasons: [],
    resolvedAtLevel: null,
    alternatives: [],
    isSensitive,
    shouldLearn: !isSensitive,
    shouldAutofill: !isSensitive,
  };
}
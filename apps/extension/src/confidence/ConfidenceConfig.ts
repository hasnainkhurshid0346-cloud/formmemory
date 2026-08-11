/**
 * ConfidenceConfig
 *
 * WHAT: The single source of truth for confidence thresholds and
 *       autofill decision rules.
 * WHY:  Confidence is used across the extension. If we scatter magic
 *       numbers everywhere, tuning the system becomes impossible.
 *       One config, one place to change.
 * HOW:  Pure data. No logic. Consumed by the ConfidenceEngine.
 *
 * FUTURE:
 * These values will eventually be user-configurable in settings.
 * The structure here makes that trivial — just replace the constant
 * with a value loaded from chrome.storage.
 */

import type { AutofillMode } from '@formmemory/types';

// ─── Threshold Levels ────────────────────────────────────────────────────────

/**
 * Named confidence levels with their numeric boundaries.
 *
 * A confidence score falls into exactly one level:
 *   very_high: [0.95, 1.00]
 *   high:      [0.80, 0.95)
 *   medium:    [0.60, 0.80)
 *   low:       [0.00, 0.60)
 */
export const CONFIDENCE_THRESHOLDS = {
  veryHigh: 0.95,
  high: 0.80,
  medium: 0.60,
} as const;

// ─── Action Decision Table ───────────────────────────────────────────────────

/**
 * The action to take for each combination of confidence level and mode.
 *
 * Reading the table:
 *   ACTION_TABLE[mode][confidenceLevel] = action to take
 *
 * The three modes represent user preferences from least to most aggressive:
 *   manual  → user must always click a suggestion
 *   suggest → show suggestions inline; user clicks to fill
 *   smart   → autofill high-confidence fields automatically
 */
export const ACTION_TABLE: Readonly<
  Record<
    AutofillMode,
    Readonly<Record<'very_high' | 'high' | 'medium' | 'low', 'autofill' | 'suggest' | 'ask' | 'skip'>>
  >
> = {
  manual: {
    very_high: 'suggest',
    high: 'suggest',
    medium: 'suggest',
    low: 'skip',
  },
  suggest: {
    very_high: 'suggest',
    high: 'suggest',
    medium: 'ask',
    low: 'skip',
  },
  smart: {
    very_high: 'autofill',
    high: 'autofill',
    medium: 'ask',
    low: 'skip',
  },
};

// ─── Safe Mode Override ──────────────────────────────────────────────────────

/**
 * When Safe Mode is enabled, aggressive autofill actions are downgraded.
 * This makes the extension always ask before filling, regardless of mode.
 *
 * Mapping: what to downgrade each action to under Safe Mode.
 */
export const SAFE_MODE_DOWNGRADES: Readonly<
  Record<'autofill' | 'suggest' | 'ask' | 'skip', 'autofill' | 'suggest' | 'ask' | 'skip'>
> = {
  autofill: 'ask',
  suggest: 'suggest',
  ask: 'ask',
  skip: 'skip',
};
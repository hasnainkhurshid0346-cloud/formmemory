/**
 * ValueSelector
 *
 * WHAT: Picks one value from a set of candidates for the same canonical field.
 * WHY:  Users often have multiple values per field type (Personal + Work email,
 *       Mobile + Home phone). The Matching Engine needs a consistent rule
 *       for which one to suggest first.
 * HOW:  Simple priority list: preferred > newest > first.
 *
 * FUTURE:
 * Stage 12 (Learning Engine) will add context-aware selection — remembering
 * which alternative the user picked on which domain. The interface here is
 * designed so that future logic can drop in without changing callers.
 */

import type { ProfileField } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ValueSelectionResult {
  /** The chosen field, or null if candidates was empty. */
  selected: ProfileField | null;
  /** All other candidates that were not selected. */
  alternatives: ProfileField[];
  /** Human-readable reason for the selection. */
  reason: string;
}

// ─── Selector ────────────────────────────────────────────────────────────────

/**
 * Pick the best field from a list of candidates.
 * All candidates should share the same canonicalField.
 */
export function selectValue(candidates: ProfileField[]): ValueSelectionResult {
  if (candidates.length === 0) {
    return {
      selected: null,
      alternatives: [],
      reason: 'No stored values match this field type',
    };
  }

  if (candidates.length === 1) {
    return {
      selected: candidates[0]!,
      alternatives: [],
      reason: 'Only one stored value matches this field type',
    };
  }

  // Multiple candidates. Try preferred first.
  const preferred = candidates.find((c) => c.isPreferred);
  if (preferred) {
    return {
      selected: preferred,
      alternatives: candidates.filter((c) => c.id !== preferred.id),
      reason: buildReason(preferred, 'preferred value'),
    };
  }

  // No preferred value — use the most recently updated
  const sorted = [...candidates].sort((a, b) => b.updatedAt - a.updatedAt);
  const winner = sorted[0]!;

  return {
    selected: winner,
    alternatives: sorted.slice(1),
    reason: buildReason(winner, 'most recently updated'),
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildReason(field: ProfileField, why: string): string {
  const labelPart = field.label ? ` "${field.label}"` : '';
  return `Selected${labelPart} because it is the ${why}`;
}
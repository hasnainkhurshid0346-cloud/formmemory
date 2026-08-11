/**
 * Level 7: Learned Aliases (real implementation)
 *
 * WHAT: Match against user-created corrections and learned aliases.
 * WHY:  When the user tells us "on university.edu, 'ID Number' means
 *       STUDENT_ID," we should honor that mapping for that domain.
 * HOW:  The FieldIntelligenceEngine holds a snapshot of the user's
 *       corrections and aliases (fetched via message passing on load).
 *       This level does synchronous lookups against that snapshot.
 *
 * PRIORITY (highest first):
 *   1. Exact correction for this label on this domain
 *   2. Exact correction for this label on any domain
 *   3. Alias for this label scoped to this domain
 *   4. Alias for this label with no domain scope (global)
 *
 * SNAPSHOT MODEL:
 * We do not query IndexedDB per field — that would be expensive.
 * Instead the engine holds an in-memory snapshot that gets refreshed
 * whenever aliases or corrections change (background broadcasts an update).
 */

import { normalizeForAliasMatch } from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';
import type { FieldCorrection, FieldAlias } from '@formmemory/types';

// ─── Snapshot Type ───────────────────────────────────────────────────────────

/**
 * The user's learned data, indexed by normalized label for fast lookup.
 */
export interface LearnedDataSnapshot {
  corrections: Map<string, FieldCorrection[]>;
  aliases: Map<string, FieldAlias[]>;
}

/**
 * An empty snapshot — used when no learned data has been loaded yet.
 */
export function emptyLearnedDataSnapshot(): LearnedDataSnapshot {
  return {
    corrections: new Map(),
    aliases: new Map(),
  };
}

/**
 * Build a snapshot from raw arrays.
 */
export function buildLearnedDataSnapshot(
  corrections: FieldCorrection[],
  aliases: FieldAlias[]
): LearnedDataSnapshot {
  const correctionsByLabel = new Map<string, FieldCorrection[]>();
  for (const correction of corrections) {
    const key = correction.originalAlias
      ? normalizeForAliasMatch(correction.originalAlias)
      : '';
    if (!key) continue;
    const existing = correctionsByLabel.get(key) ?? [];
    existing.push(correction);
    correctionsByLabel.set(key, existing);
  }

  const aliasesByLabel = new Map<string, FieldAlias[]>();
  for (const alias of aliases) {
    const key = alias.normalizedText;
    if (!key) continue;
    const existing = aliasesByLabel.get(key) ?? [];
    existing.push(alias);
    aliasesByLabel.set(key, existing);
  }

  return { corrections: correctionsByLabel, aliases: aliasesByLabel };
}

// ─── Classifier ──────────────────────────────────────────────────────────────

export function classifyByLearnedAliases(
  descriptor: {
    label: string | null;
    domain: string;
  },
  snapshot: LearnedDataSnapshot
): LevelSignal[] {
  if (!descriptor.label) return [];

  const normalized = normalizeForAliasMatch(descriptor.label);
  if (!normalized) return [];

  const signals: LevelSignal[] = [];

  // ── Priority 1 & 2: corrections ──
  const corrections = snapshot.corrections.get(normalized) ?? [];
  const domainCorrection = corrections.find((c) => c.domain === descriptor.domain);
  const globalCorrection = corrections.find((c) => c.domain === null);

  if (domainCorrection) {
    signals.push({
      level: 7,
      canonicalField: domainCorrection.correctedField,
      confidence: 0.99, // Explicit user correction on this domain is nearly authoritative
      reason: {
        type: 'user_correction',
        description: `You corrected this label to ${domainCorrection.correctedField} on ${descriptor.domain}`,
        contribution: 0.99,
      },
    });
    // A domain correction wins — do not also emit global correction
    // But we do still emit lower-priority aliases for the combiner's alternatives
  } else if (globalCorrection) {
    signals.push({
      level: 7,
      canonicalField: globalCorrection.correctedField,
      confidence: 0.95,
      reason: {
        type: 'user_correction',
        description: `You corrected this label to ${globalCorrection.correctedField}`,
        contribution: 0.95,
      },
    });
  }

  // ── Priority 3 & 4: aliases ──
  const aliases = snapshot.aliases.get(normalized) ?? [];

  for (const alias of aliases) {
    // Match domain scope
    if (alias.domain !== null && alias.domain !== descriptor.domain) continue;

    const isDomainScoped = alias.domain === descriptor.domain;
    const boost = isDomainScoped ? 1.0 : 0.9;
    const effectiveConfidence = Math.min(alias.confidence * boost, 0.94); // cap below correction level

    signals.push({
      level: 7,
      canonicalField: alias.canonicalField,
      confidence: effectiveConfidence,
      reason: {
        type: 'learned_alias',
        description: isDomainScoped
          ? `Learned on ${descriptor.domain}: "${alias.aliasText}" → ${alias.canonicalField}`
          : `Learned alias: "${alias.aliasText}" → ${alias.canonicalField}`,
        contribution: effectiveConfidence,
      },
    });
  }

  return signals;
}
/**
 * Level 5: Label Analysis
 *
 * WHAT: Match the human-readable label against our built-in aliases.
 * WHY:  Labels are what users see. "Academic Institution", "College Name",
 *       and "University" all mean the same thing to a human — and now
 *       to FormMemory too.
 * HOW:  Try exact matches first, then contains matches, using the
 *       BuiltinAliases taxonomy. Also fall back to fuzzy matching
 *       for uncommon phrasings.
 *
 * We check three label sources in order:
 *   1. label   (from <label for="id">)
 *   2. ariaLabel
 *   3. placeholder (weakest — placeholders are hints, not labels)
 */

import { calculateSimilarity } from '@formmemory/shared';
import {
  BUILTIN_ALIASES,
  lookupBuiltinAlias,
  normalizeForAliasMatch,
} from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';

const LABEL_FUZZY_THRESHOLD = 0.80;

/**
 * Confidence weight per source. Labels are strongest, placeholders are weakest.
 */
const SOURCE_WEIGHTS = {
  label: 1.0,
  ariaLabel: 0.95,
  placeholder: 0.72,
} as const;

export function classifyByLabelAnalysis(descriptor: {
  label: string | null;
  ariaLabel: string | null;
  placeholder: string | null;
}): LevelSignal[] {
  const signals: LevelSignal[] = [];

  const sources: Array<{ text: string; source: keyof typeof SOURCE_WEIGHTS }> = [];
  if (descriptor.label) sources.push({ text: descriptor.label, source: 'label' });
  if (descriptor.ariaLabel) sources.push({ text: descriptor.ariaLabel, source: 'ariaLabel' });
  if (descriptor.placeholder) sources.push({ text: descriptor.placeholder, source: 'placeholder' });

  for (const { text, source } of sources) {
    // Try direct alias match
    const aliasMatch = lookupBuiltinAlias(text);
    if (aliasMatch) {
      const weight = SOURCE_WEIGHTS[source];
      const adjustedConfidence = aliasMatch.confidence * weight;

      signals.push({
        level: 5,
        canonicalField: aliasMatch.canonicalField,
        confidence: adjustedConfidence,
        reason: {
          type:
            source === 'label'
              ? 'label_match'
              : source === 'ariaLabel'
                ? 'aria_label_match'
                : 'placeholder_match',
          description: `${sourceLabel(source)} "${text}" matches "${aliasMatch.matchedPhrase}"`,
          contribution: adjustedConfidence,
        },
      });
      continue; // don't also fuzzy-match this same source
    }

    // Fuzzy fallback — check similarity against all known alias phrases
    const fuzzyMatch = fuzzyMatchAlias(text);
    if (fuzzyMatch) {
      const weight = SOURCE_WEIGHTS[source];
      const adjustedConfidence = fuzzyMatch.confidence * weight;

      signals.push({
        level: 5,
        canonicalField: fuzzyMatch.canonicalField,
        confidence: adjustedConfidence,
        reason: {
          type:
            source === 'label'
              ? 'label_match'
              : source === 'ariaLabel'
                ? 'aria_label_match'
                : 'placeholder_match',
          description: `${sourceLabel(source)} "${text}" fuzzy-matches "${fuzzyMatch.matchedPhrase}"`,
          contribution: adjustedConfidence,
        },
      });
    }
  }

  return signals;
}

// ─── Fuzzy Alias Matching ────────────────────────────────────────────────────

interface FuzzyAliasMatch {
  canonicalField: LevelSignal['canonicalField'];
  confidence: number;
  matchedPhrase: string;
}

function fuzzyMatchAlias(text: string): FuzzyAliasMatch | null {
  const normalized = normalizeForAliasMatch(text);
  if (normalized.length < 3) return null;

  let bestScore = 0;
  let best: FuzzyAliasMatch | null = null;

  for (const alias of BUILTIN_ALIASES) {
    // Only fuzzy-match against 'equals' aliases (contains would false-positive too easily)
    if (alias.matchType !== 'equals') continue;

    const score = calculateSimilarity(normalized, alias.phrase);
    if (score > bestScore && score >= LABEL_FUZZY_THRESHOLD) {
      bestScore = score;
      // Reduce confidence based on similarity
      const scaledConfidence = alias.confidence * (0.7 + 0.3 * score);
      best = {
        canonicalField: alias.canonicalField as LevelSignal['canonicalField'],
        confidence: scaledConfidence,
        matchedPhrase: alias.phrase,
      };
    }
  }

  return best;
}

function sourceLabel(source: keyof typeof SOURCE_WEIGHTS): string {
  return source === 'label' ? 'Label' : source === 'ariaLabel' ? 'aria-label' : 'Placeholder';
}
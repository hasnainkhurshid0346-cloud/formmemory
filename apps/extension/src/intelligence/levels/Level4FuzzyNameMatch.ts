/**
 * Level 4: Fuzzy Name Matching
 *
 * WHAT: When exact pattern matching fails, try fuzzy string similarity.
 * WHY:  Websites sometimes use variations of common patterns:
 *       "user_frst_name" (typo), "eml_addr" (abbreviation),
 *       "phon_no" (unusual spelling).
 * HOW:  Compare the normalized name against every known pattern
 *       using the Dice coefficient similarity from @formmemory/shared.
 *
 * We only accept fuzzy matches above a threshold (0.75)
 * and reduce confidence based on how close the match was.
 */

import { calculateSimilarity } from '@formmemory/shared';
import { KNOWN_PATTERNS, normalizeForPatternMatch } from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';

const FUZZY_THRESHOLD = 0.75;

export function classifyByFuzzyNameMatch(descriptor: {
  htmlId: string | null;
  htmlName: string | null;
}): LevelSignal | null {
  // Try name first, then id
  const candidates = [descriptor.htmlName, descriptor.htmlId].filter(
    (v): v is string => typeof v === 'string' && v.length > 0
  );

  if (candidates.length === 0) return null;

  let bestScore = 0;
  let bestPattern: string | null = null;
  let bestCanonicalField: string | null = null;
  let bestPatternConfidence = 0;
  let bestSourceValue: string | null = null;

  for (const raw of candidates) {
    const normalized = normalizeForPatternMatch(raw);
    if (normalized.length < 3) continue; // too short for meaningful fuzzy match

    for (const entry of KNOWN_PATTERNS) {
      // Only compare against exact-type patterns
      // (suffix patterns are already flexible enough)
      if (entry.matchType !== 'exact') continue;

      const score = calculateSimilarity(normalized, entry.pattern);
      if (score > bestScore && score >= FUZZY_THRESHOLD) {
        bestScore = score;
        bestPattern = entry.pattern;
        bestCanonicalField = entry.canonicalField;
        bestPatternConfidence = entry.confidence;
        bestSourceValue = raw;
      }
    }
  }

  if (!bestCanonicalField || !bestPattern) return null;

  // Reduce confidence based on similarity score
  // Score 1.0 → full pattern confidence
  // Score 0.75 (threshold) → 60% of pattern confidence
  const scaledConfidence = bestPatternConfidence * (0.6 + 0.4 * bestScore);

  return {
    level: 4,
    canonicalField: bestCanonicalField as LevelSignal['canonicalField'],
    confidence: scaledConfidence,
    reason: {
      type: 'fuzzy_name_match',
      description: `"${bestSourceValue}" fuzzy-matches pattern "${bestPattern}" (${Math.round(bestScore * 100)}% similar)`,
      contribution: scaledConfidence,
    },
  };
}
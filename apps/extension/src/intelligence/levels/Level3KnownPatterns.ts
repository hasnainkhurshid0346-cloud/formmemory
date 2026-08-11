/**
 * Level 3: Known Patterns
 *
 * WHAT: Match field name/id against the hand-curated pattern database.
 * WHY:  Websites use predictable field names like "fname", "email", "zip".
 *       Direct string lookup is fast and reliable.
 * HOW:  Normalize the name/id, then look up in KnownPatterns.
 *
 * We try the id first, then the name. The first hit wins.
 * If both hit different fields, we return two signals for the combiner to weigh.
 */

import { lookupKnownPattern } from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';

export function classifyByKnownPatterns(descriptor: {
  htmlId: string | null;
  htmlName: string | null;
}): LevelSignal[] {
  const signals: LevelSignal[] = [];

  const idMatch = lookupKnownPattern(descriptor.htmlId);
  if (idMatch) {
    signals.push({
      level: 3,
      canonicalField: idMatch.canonicalField,
      confidence: idMatch.confidence,
      reason: {
        type: idMatch.matchType === 'exact' ? 'exact_name_match' : 'fuzzy_name_match',
        description: `id "${descriptor.htmlId}" matches known pattern "${idMatch.matchedPattern}"`,
        contribution: idMatch.confidence,
      },
    });
  }

  const nameMatch = lookupKnownPattern(descriptor.htmlName);
  if (nameMatch) {
    signals.push({
      level: 3,
      canonicalField: nameMatch.canonicalField,
      confidence: nameMatch.confidence,
      reason: {
        type: nameMatch.matchType === 'exact' ? 'exact_name_match' : 'fuzzy_name_match',
        description: `name "${descriptor.htmlName}" matches known pattern "${nameMatch.matchedPattern}"`,
        contribution: nameMatch.confidence,
      },
    });
  }

  return signals;
}
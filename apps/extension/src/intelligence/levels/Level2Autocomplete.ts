/**
 * Level 2: Autocomplete Attribute
 *
 * WHAT: Classify based on the W3C autocomplete attribute.
 * WHY:  When a website explicitly declares autocomplete="given-name",
 *       the intent is unambiguous. This is our highest-quality signal.
 * HOW:  Look up in the AutocompleteMap taxonomy.
 */

import { lookupAutocomplete } from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';

export function classifyByAutocomplete(descriptor: {
  autocomplete: string | null;
}): LevelSignal | null {
  const canonicalField = lookupAutocomplete(descriptor.autocomplete);
  if (!canonicalField) return null;

  const rawValue = descriptor.autocomplete ?? '';

  return {
    level: 2,
    canonicalField,
    confidence: 1.0, // Autocomplete is authoritative when specified correctly
    reason: {
      type: 'autocomplete',
      description: `Autocomplete attribute is "${rawValue}"`,
      contribution: 1.0,
    },
  };
}
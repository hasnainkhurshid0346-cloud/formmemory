/**
 * OptionMatcher
 *
 * Matches a user's stored value to the best option in a select/radio/checkbox group.
 *
 * Strategy:
 *   1. Fast local checks (exact/normalized) — free, instant
 *   2. AI fallback via Edge Function — handles everything else
 *
 * The AI is smart enough to handle countries, states, genders, degrees,
 * translations, abbreviations, typos — no hardcoded tables needed.
 */

import type { FieldOption } from './OptionExtractor';
import { supabase } from '../shared/supabaseClient';
import { createLogger } from '../shared/logger';

const log = createLogger('Intel');

const EDGE_FUNCTION_NAME = 'classify-field';

// In-memory cache per session
const cache = new Map<string, MatchResult | null>();
const pending = new Map<string, Promise<MatchResult | null>>();

export interface MatchResult {
  option: FieldOption;
  strategy: 'exact' | 'normalized' | 'ai';
  confidence: number;
}

// ─── Sync fast matching ────────────────────────────────────────────────

/**
 * Quick synchronous match. Returns null if no exact/normalized match found.
 * Use this first; if it returns null, fall back to matchOptionWithAi().
 */
export function matchOptionSync(
  userValue: string,
  options: FieldOption[]
): MatchResult | null {
  if (!userValue || options.length === 0) return null;

  // Strategy 1: Exact match on value or label
  for (const option of options) {
    if (option.value === userValue || option.label === userValue) {
      return { option, strategy: 'exact', confidence: 1.0 };
    }
  }

  const userNorm = normalize(userValue);
  if (!userNorm) return null;

  // Strategy 2: Normalized exact match
  for (const option of options) {
    if (
      normalize(option.value) === userNorm ||
      normalize(option.label) === userNorm
    ) {
      return { option, strategy: 'normalized', confidence: 0.98 };
    }
  }

  return null;
}

// ─── Async AI matching ─────────────────────────────────────────────────

/**
 * Full match with AI fallback.
 * First tries sync matching, then calls AI if needed and enabled.
 */
export async function matchOption(
  userValue: string,
  options: FieldOption[],
  fieldLabel: string,
  aiEnabled: boolean
): Promise<MatchResult | null> {
  // Try sync first
  const syncMatch = matchOptionSync(userValue, options);
  if (syncMatch) return syncMatch;

  // If AI disabled, we're done
  if (!aiEnabled) return null;

  return matchOptionWithAi(userValue, options, fieldLabel);
}

/**
 * Call AI to match the user value to the best option.
 */
async function matchOptionWithAi(
  userValue: string,
  options: FieldOption[],
  fieldLabel: string
): Promise<MatchResult | null> {
  const fingerprint = computeFingerprint(userValue, options, fieldLabel);

  // Check cache
  if (cache.has(fingerprint)) {
    return cache.get(fingerprint) ?? null;
  }

  // Check pending
  const pendingPromise = pending.get(fingerprint);
  if (pendingPromise) return pendingPromise;

  const promise = (async (): Promise<MatchResult | null> => {
    try {
      const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
        body: {
          mode: 'match_option',
          fingerprint,
          fieldLabel,
          userValue,
          options: options.map((o) => o.label),
        },
      });

      if (error) {
        log.warn('AI option match failed:', error.message);
        return null;
      }

      if (!data || !data.matchedOption) {
        log.info(`AI found no match for "${userValue}" in ${options.length} options`);
        cache.set(fingerprint, null);
        return null;
      }

      // Find the option whose label matches what AI returned
      const matchedOption = options.find((o) => o.label === data.matchedOption);
      if (!matchedOption) {
        log.warn(`AI returned invalid match: ${data.matchedOption}`);
        cache.set(fingerprint, null);
        return null;
      }

      const result: MatchResult = {
        option: matchedOption,
        strategy: 'ai',
        confidence: data.confidence ?? 0.85,
      };

      log.info(
        `AI matched "${userValue}" → "${matchedOption.label}" ` +
          `(${Math.round(result.confidence * 100)}%${data.cached ? ', cached' : ''})`
      );

      cache.set(fingerprint, result);
      return result;
    } catch (err) {
      log.warn('AI option match error:', err);
      return null;
    }
  })();

  pending.set(fingerprint, promise);
  promise.finally(() => pending.delete(fingerprint));

  return promise;
}

// ─── Helpers ───────────────────────────────────────────────────────────

function normalize(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeFingerprint(
  userValue: string,
  options: FieldOption[],
  fieldLabel: string
): string {
  const sortedLabels = options.map((o) => o.label).sort().join('||');
  return `${normalize(fieldLabel)}||${normalize(userValue)}||${sortedLabels}`;
}
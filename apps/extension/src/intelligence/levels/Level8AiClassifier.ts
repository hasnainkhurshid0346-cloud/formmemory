/**
 * Level 8: AI Semantic Classification
 *
 * Uses AI (Groq via Supabase Edge Function) to classify fields
 * that Levels 1-7 couldn't figure out.
 *
 * Called ONLY when Levels 1-7 return confidence < 0.5.
 * Sends field metadata (never user values) to the Edge Function.
 * Cached locally + globally.
 *
 * Privacy:
 *   - Never sends user field VALUES
 *   - Never sends sensitive field metadata
 *   - Only sends: label, name, placeholder, section context
 *   - Requires user opt-in (settings toggle)
 *   - Requires authentication
 */

import type {
  CanonicalFieldType,
  FieldDescriptor,
} from '@formmemory/types';
import type { LevelSignal } from '../ClassificationCombiner';
import { supabase } from '../../shared/supabaseClient';
import { createLogger } from '../../shared/logger';
import { aiClassificationCache } from '../AiClassificationCache';

const log = createLogger('Intel');

const EDGE_FUNCTION_NAME = 'classify-field';
const REQUEST_TIMEOUT_MS = 5000;

/**
 * Compute a stable fingerprint for a field.
 * Same fingerprint = same field = same classification.
 */
function computeFingerprint(descriptor: FieldDescriptor): string {
  const parts = [
    (descriptor.label ?? '').toLowerCase().trim(),
    (descriptor.htmlName ?? '').toLowerCase().trim(),
    (descriptor.placeholder ?? '').toLowerCase().trim(),
    (descriptor.parentSectionLabel ?? '').toLowerCase().trim(),
  ];
  return parts.join('||');
}

/**
 * Extract context from surrounding text.
 */
function extractContext(descriptor: FieldDescriptor): string {
  const parts: string[] = [];
  if (descriptor.parentSectionLabel) {
    parts.push(`Section: ${descriptor.parentSectionLabel}`);
  }
  if (descriptor.formName) {
    parts.push(`Form: ${descriptor.formName}`);
  }
  if (descriptor.nearbyText && descriptor.nearbyText.length > 0) {
    parts.push(`Nearby: ${descriptor.nearbyText.slice(0, 3).join(', ')}`);
  }
  return parts.join(' | ');
}

/**
 * Call the Supabase Edge Function to classify a field via AI.
 */
async function callAiClassifier(descriptor: FieldDescriptor): Promise<{
  canonicalField: string;
  confidence: number;
  reasoning: string;
  cached: boolean;
}> {
  const body = {
    label: descriptor.label,
    name: descriptor.htmlName,
    placeholder: descriptor.placeholder,
    context: extractContext(descriptor),
    fingerprint: computeFingerprint(descriptor),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const { data, error } = await supabase.functions.invoke(EDGE_FUNCTION_NAME, {
      body,
    });

    clearTimeout(timeout);

    if (error) {
      throw new Error(`Edge Function error: ${error.message}`);
    }

    if (!data || typeof data.canonicalField !== 'string') {
      throw new Error('Invalid response shape from AI classifier');
    }

    return data as {
      canonicalField: string;
      confidence: number;
      reasoning: string;
      cached: boolean;
    };
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

/**
 * Classify a field using AI.
 * Returns a LevelSignal if successful, null on failure or if not applicable.
 */
export async function classifyByAi(
  descriptor: FieldDescriptor,
  isEnabled: boolean
): Promise<LevelSignal | null> {
  // Not enabled by user
  if (!isEnabled) return null;

  // Skip sensitive fields — never send to AI
  if (descriptor.isSensitive) return null;

  // Skip if no useful metadata (can't classify empty fields anyway)
  if (!descriptor.label && !descriptor.htmlName && !descriptor.placeholder) {
    return null;
  }

  const fingerprint = computeFingerprint(descriptor);

  // Check local cache
 const cached = aiClassificationCache.get(fingerprint);
if (cached) {
  log.info(
    `AI cache hit: ${cached.canonicalField} (${Math.round(cached.confidence * 100)}%)`
  );
  return buildSignal(cached.canonicalField, cached.confidence, cached.reasoning);
}

// Check pending
const pending = aiClassificationCache.getPending(fingerprint);
if (pending) {
  try {
    const result = await pending;
    return buildSignal(result.canonicalField, result.confidence, result.reasoning);
  } catch {
    return null;
  }
}

// Make the call — return CachedResult shape (includes timestamp)
const promise: Promise<import('../AiClassificationCache').CachedResult> = (async () => {
  try {
    const result = await callAiClassifier(descriptor);

    log.info(
      `AI classified "${descriptor.label ?? descriptor.htmlName}" as ` +
        `${result.canonicalField} (${Math.round(result.confidence * 100)}%, ` +
        `${result.cached ? 'global cache' : 'fresh'})`
    );

    const cachedResult = {
      canonicalField: result.canonicalField as CanonicalFieldType | 'UNKNOWN',
      confidence: result.confidence,
      reasoning: result.reasoning,
    };
    aiClassificationCache.set(fingerprint, cachedResult);

    // Return with timestamp for the CachedResult type
    return {
      ...cachedResult,
      timestamp: Date.now(),
    };
  } catch (err) {
    log.warn(
      `AI classification failed for "${descriptor.label ?? descriptor.htmlName}": ${
        err instanceof Error ? err.message : String(err)
      }`
    );
    throw err;
  }
})();

aiClassificationCache.setPending(fingerprint, promise);

  try {
    const result = await promise;
    return buildSignal(result.canonicalField, result.confidence, result.reasoning);
  } catch {
    return null;
  }
}

/**
 * Build a LevelSignal from an AI classification result.
 */
function buildSignal(
  canonicalField: CanonicalFieldType | 'UNKNOWN',
  confidence: number,
  reasoning: string
): LevelSignal | null {
  if (canonicalField === 'UNKNOWN') return null;

  return {
  level: 8,
  canonicalField,
  confidence,
  reason: {
    type: 'ai_classification',
    description: reasoning || `AI classified as ${canonicalField}`,
    contribution: confidence,
  },
};
}
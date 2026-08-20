/**
 * AiClassificationCache
 *
 * In-memory cache of AI classification results.
 * Prevents duplicate Edge Function calls within a page session.
 *
 * The Edge Function has its own global cache in Supabase, so cache hits
 * are cheap either way. This local cache just avoids the network round trip.
 */

import type { CanonicalFieldType, ClassificationReason } from '@formmemory/types';

interface CachedResult {
  canonicalField: CanonicalFieldType | 'UNKNOWN';
  confidence: number;
  reasoning: string;
  timestamp: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

class AiClassificationCacheImpl {
  private cache = new Map<string, CachedResult>();
  private pending = new Map<string, Promise<CachedResult>>();

  /**
   * Get a cached result, or null if not cached / expired.
   */
  get(fingerprint: string): CachedResult | null {
    const entry = this.cache.get(fingerprint);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
      this.cache.delete(fingerprint);
      return null;
    }

    return entry;
  }

  /**
   * Store a result in the cache.
   */
  set(fingerprint: string, result: Omit<CachedResult, 'timestamp'>): void {
    this.cache.set(fingerprint, {
      ...result,
      timestamp: Date.now(),
    });
  }

  /**
   * If a request for this fingerprint is already in flight, return the same promise.
   * Prevents duplicate concurrent calls.
   */
  getPending(fingerprint: string): Promise<CachedResult> | null {
    return this.pending.get(fingerprint) ?? null;
  }

  setPending(fingerprint: string, promise: Promise<CachedResult>): void {
    this.pending.set(fingerprint, promise);
    // Clean up after resolution
    promise.finally(() => this.pending.delete(fingerprint));
  }

  clear(): void {
    this.cache.clear();
    this.pending.clear();
  }
}

export const aiClassificationCache = new AiClassificationCacheImpl();

export type { CachedResult };
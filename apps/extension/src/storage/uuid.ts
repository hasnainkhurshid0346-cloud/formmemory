/**
 * UUID Generator
 *
 * WHAT: Wraps the browser's built-in crypto.randomUUID() for RFC4122 UUIDv4.
 * WHY:  We want a consistent way to generate IDs across the codebase.
 *       The wrapper also gives us a single place to swap the implementation
 *       if we ever need to (e.g., for older browsers).
 *
 * NOTE: crypto.randomUUID() is available in all Chromium browsers
 *       from Chrome 92+ (2021). Manifest V3 requires Chrome 88+,
 *       so we can rely on it.
 */

import type { UUID } from '@formmemory/types';

/**
 * Generate a new UUID v4.
 * Uses the browser's built-in cryptographically secure random UUID generator.
 */
export function generateUUID(): UUID {
  return crypto.randomUUID() as UUID;
}
/**
 * Common utility types used throughout FormMemory.
 *
 * These are small building blocks that appear in many other types.
 *
 * NOTE: CanonicalFieldType lives in fields.ts (owns the vocabulary).
 * This file only contains primitive/utility types.
 */

/**
 * A branded type for UUIDs. This prevents accidentally passing
 * a plain string where a UUID is required.
 *
 * Example:
 *   const id: UUID = 'abc' as UUID;     // deliberate cast
 *   const id: UUID = someRandomString;   // TypeScript error
 */
export type UUID = string & { readonly __brand: 'UUID' };

/**
 * A timestamp represented as a Unix millisecond timestamp.
 * We use numbers (not Date objects) because they serialize
 * cleanly to JSON and store well in IndexedDB.
 */
export type Timestamp = number;

/**
 * A domain name like "example.com" or "university.edu"
 */
export type Domain = string;

/**
 * Groups canonical fields into logical categories.
 * Used for display in the UI.
 */
export type CanonicalFieldCategory =
  | 'identity'
  | 'contact'
  | 'address'
  | 'education'
  | 'employment'
  | 'personal'
  | 'document'
  | 'family'
  | 'online_presence'
  | 'job_experience'
  | 'compensation'
  | 'availability'
  | 'files'
  | 'cover_letter'
  | 'references'
  | 'work_authorization'
  | 'eeo_demographics'
  | 'legal_questions'
  | 'referral'
  | 'job_additional'
  | 'custom';

// Re-export CanonicalFieldType from fields.ts for backward compatibility.
// Any old code doing `import { CanonicalFieldType } from './common.js'` still works.
export type { CanonicalFieldType } from './fields.js';
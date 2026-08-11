/**
 * NoveltyChecker
 *
 * WHAT: Decides whether a value the user typed is new to the profile.
 * WHY:  If they typed the same email that is already stored, no prompt.
 *       If they typed a slight variation (different casing, trailing space),
 *       we still consider it a duplicate.
 * HOW:  Normalize both values (trim + lowercase for text; digits-only for phone)
 *       and compare.
 *
 * WHAT COUNTS AS "SAME":
 *   - Exact match after trim
 *   - Case-insensitive match for text-like fields
 *   - Digits-only match for phone-like fields
 *   - Otherwise, different values are treated as novel
 */

import type { CanonicalFieldType, UserProfile } from '@formmemory/types';

// ─── API ─────────────────────────────────────────────────────────────────────

export interface NoveltyResult {
  isNovel: boolean;
  /**
   * If not novel, the ID of the existing field that matches.
   * Useful for offering "update existing" as an alternative to "save new."
   */
  matchingFieldId: string | null;
}

export class NoveltyChecker {
  /**
   * Check whether typedValue is new for this canonical field in this profile.
   */
  check(params: {
    typedValue: string;
    canonicalField: CanonicalFieldType;
    profile: UserProfile | null;
  }): NoveltyResult {
    const { typedValue, canonicalField, profile } = params;

    if (!profile) {
      // No profile means we cannot compare — treat everything as novel
      // The prompt UI will handle the "no profile" case gracefully
      return { isNovel: true, matchingFieldId: null };
    }

    const normalizedTyped = normalize(typedValue, canonicalField);
    if (!normalizedTyped) {
      // Empty after normalization — not worth learning
      return { isNovel: false, matchingFieldId: null };
    }

    for (const field of profile.fields) {
      if (field.canonicalField !== canonicalField) continue;

      const normalizedStored = normalize(field.value, canonicalField);
      if (normalizedStored === normalizedTyped) {
        return { isNovel: false, matchingFieldId: field.id };
      }
    }

    return { isNovel: true, matchingFieldId: null };
  }
}

export const noveltyChecker = new NoveltyChecker();

// ─── Normalization ───────────────────────────────────────────────────────────

/**
 * Normalize a value for comparison. Different field types have different rules.
 */
function normalize(value: string, canonicalField: CanonicalFieldType): string {
  const trimmed = value.trim();

  if (isPhoneLike(canonicalField)) {
    // Compare only digits — ignore formatting differences
    return trimmed.replace(/\D/g, '');
  }

  if (isEmailLike(canonicalField)) {
    // Emails are case-insensitive
    return trimmed.toLowerCase();
  }

  // General: case-insensitive + collapse whitespace
  return trimmed.toLowerCase().replace(/\s+/g, ' ');
}

function isPhoneLike(field: CanonicalFieldType): boolean {
  return (
    field === 'PHONE' ||
    field === 'ALTERNATE_PHONE' ||
    field === 'WORK_PHONE' ||
    field === 'EMERGENCY_CONTACT_PHONE'
  );
}

function isEmailLike(field: CanonicalFieldType): boolean {
  return field === 'EMAIL' || field === 'WORK_EMAIL';
}
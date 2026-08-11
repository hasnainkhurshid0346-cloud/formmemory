/**
 * SensitiveAutocomplete
 *
 * WHAT: The set of W3C autocomplete values that are always sensitive.
 * WHY:  These are the highest-confidence sensitivity signals possible.
 *       If a field explicitly declares itself as "new-password" or
 *       "cc-number", we should never learn or fill it.
 * HOW:  Direct set lookup.
 *
 * Note: This is a subset of what SensitivityDetector checks.
 * SensitivityDetector also checks names, labels, and placeholders.
 * This file specifically covers the autocomplete standard.
 */

/**
 * W3C autocomplete values that are always sensitive.
 * These fields must never be learned, autofilled, or synced.
 */
export const SENSITIVE_AUTOCOMPLETE_VALUES: ReadonlySet<string> = new Set([
  // Passwords
  'new-password',
  'current-password',

  // 2FA / OTP
  'one-time-code',

  // Payment cards
  'cc-number',
  'cc-csc',       // Card Security Code (CVV)
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
  'cc-type',
  'cc-name',
  'cc-given-name',
  'cc-additional-name',
  'cc-family-name',
]);

/**
 * Check whether an autocomplete value indicates a sensitive field.
 * Handles compound values like "shipping cc-number".
 */
export function isSensitiveAutocomplete(rawValue: string | null): boolean {
  if (!rawValue) return false;

  const value = rawValue.toLowerCase().trim();

  // Direct match
  if (SENSITIVE_AUTOCOMPLETE_VALUES.has(value)) return true;

  // Compound match — any token in the value being sensitive is enough
  const tokens = value.split(/\s+/);
  for (const token of tokens) {
    if (SENSITIVE_AUTOCOMPLETE_VALUES.has(token)) return true;
  }

  return false;
}
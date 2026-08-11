/**
 * SensitivityDetector
 *
 * WHAT: Early-warning detection for sensitive fields.
 * WHY:  This runs during form detection, before the full Safety Engine.
 *       It provides a fast, cheap first-pass check so we can flag
 *       sensitive fields immediately and prevent them from ever
 *       being processed further.
 *
 * The full Safety Engine (Stage 11) provides the authoritative
 * decision. This detector is the FIRST line of defense.
 */

// ─── Sensitive Signals ────────────────────────────────────────────────────────

/**
 * Input type attributes that are always sensitive.
 */
const SENSITIVE_INPUT_TYPES = new Set(['password']);

/**
 * autocomplete values that indicate sensitive fields.
 */
const SENSITIVE_AUTOCOMPLETE = new Set([
  'current-password',
  'new-password',
  'one-time-code',
  'cc-number',
  'cc-csc',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
]);

/**
 * Substrings in field names/ids/labels that indicate sensitive fields.
 * Kept broad because attackers/websites use many variations.
 */
const SENSITIVE_SUBSTRINGS = [
  // Passwords
  'password',
  'passwd',
  'pwd',
  'passphrase',
  // Credit card
  'creditcard',
  'credit-card',
  'credit_card',
  'cardnumber',
  'card-number',
  'card_number',
  'ccnumber',
  'cc-number',
  'ccnum',
  // Security codes
  'cvv',
  'cvc',
  'cvn',
  'csc',
  'securitycode',
  'security-code',
  'security_code',
  'cardverification',
  // OTP / 2FA
  'otp',
  'onetimecode',
  'one-time-code',
  'one_time_code',
  'onetimepassword',
  'verificationcode',
  'verification-code',
  'verification_code',
  'authcode',
  'auth-code',
  'auth_code',
  'authenticationcode',
  '2fa',
  'twofa',
  'two-factor',
  'mfa',
  // PIN
  'pinnumber',
  'pin-number',
  'pin_number',
  // Bank
  'accountnumber',
  'account-number',
  'account_number',
  'routingnumber',
  'routing-number',
  'routing_number',
  'iban',
  'swift',
];

/**
 * Regex patterns for exact-word matches (avoids false positives like
 * "pin" matching "spinner" or "pinterest").
 */
const SENSITIVE_WORD_PATTERNS = [
  /\bpin\b/i,
  /\bcvv\b/i,
  /\bcvc\b/i,
  /\botp\b/i,
];

// ─── Detection ────────────────────────────────────────────────────────────────

/**
 * Analyze an element and its label/context text to decide
 * whether it is sensitive.
 *
 * @param element The form field element
 * @param labelText The associated label text (may be empty)
 * @param nearbyText Text nearby the field (may be empty)
 */
export function isFieldSensitive(
  element: HTMLElement,
  labelText: string,
  nearbyText: string[]
): boolean {
  // Check input type
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement;
    if (SENSITIVE_INPUT_TYPES.has(input.type)) {
      return true;
    }
  }

  // Check autocomplete attribute
  const autocomplete = element.getAttribute('autocomplete')?.toLowerCase() ?? '';
  if (SENSITIVE_AUTOCOMPLETE.has(autocomplete)) {
    return true;
  }

  // Also check for partial autocomplete matches
  // e.g. "billing cc-number" should still match "cc-number"
  for (const sensitive of SENSITIVE_AUTOCOMPLETE) {
    if (autocomplete.includes(sensitive)) {
      return true;
    }
  }

  // Collect all identifying text for the field
  const searchText = [
    element.id,
    element.getAttribute('name'),
    element.getAttribute('aria-label'),
    element.getAttribute('placeholder'),
    labelText,
    ...nearbyText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Substring matches
  for (const substring of SENSITIVE_SUBSTRINGS) {
    if (searchText.includes(substring)) {
      return true;
    }
  }

  // Word-boundary matches
  for (const pattern of SENSITIVE_WORD_PATTERNS) {
    if (pattern.test(searchText)) {
      return true;
    }
  }

  return false;
}
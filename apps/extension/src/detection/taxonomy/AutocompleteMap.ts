/**
 * AutocompleteMap
 *
 * WHAT: Maps W3C-standard HTML autocomplete values to canonical field types.
 * WHY:  autocomplete="given-name" is 100% reliable — the website explicitly
 *       declared what this field is. This is our highest-confidence signal.
 * HOW:  Direct dictionary lookup.
 *
 * REFERENCE:
 * https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill
 * https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/autocomplete
 *
 * SPECIAL VALUES WE DO NOT MAP:
 * - "off" → website disabled autofill (informational only)
 * - "on" → website enabled autofill but did not specify what
 * - "new-password", "current-password", "cc-*", "one-time-code"
 *   → these are handled separately in SensitiveAutocomplete.ts
 */

import type { CanonicalFieldType } from '@formmemory/types';

/**
 * Direct mapping from W3C autocomplete values to canonical types.
 *
 * Autocomplete values can also include tokens like "shipping" or "billing"
 * prefixed to the actual value (e.g., "shipping street-address").
 * Our lookup handles this by normalizing before matching.
 */
export const AUTOCOMPLETE_MAP: Readonly<Record<string, CanonicalFieldType>> = {
  // ── Name ──
  name: 'FULL_NAME',
  'honorific-prefix': 'TITLE',
  'given-name': 'FIRST_NAME',
  'additional-name': 'MIDDLE_NAME',
  'family-name': 'LAST_NAME',
  'honorific-suffix': 'SUFFIX',
  nickname: 'PREFERRED_NAME',

  // ── Contact ──
  email: 'EMAIL',
  tel: 'PHONE',
  'tel-national': 'PHONE',
  url: 'WEBSITE',

  // ── Address ──
  'street-address': 'STREET_ADDRESS',
  'address-line1': 'STREET_ADDRESS',
  'address-line2': 'ADDRESS_LINE_2',
  'address-level2': 'CITY',       // per spec: city
  'address-level1': 'STATE',       // per spec: state/province
  'postal-code': 'POSTAL_CODE',
  country: 'COUNTRY',
  'country-name': 'COUNTRY',

  // ── Personal ──
  bday: 'DATE_OF_BIRTH',
  'bday-day': 'DATE_OF_BIRTH',
  'bday-month': 'DATE_OF_BIRTH',
  'bday-year': 'DATE_OF_BIRTH',
  sex: 'GENDER',
  language: 'LANGUAGE',

  // ── Work ──
  organization: 'COMPANY',
  'organization-title': 'JOB_TITLE',
};

/**
 * Look up the canonical field for a given autocomplete attribute value.
 *
 * Handles:
 * - Simple values: "email" → EMAIL
 * - Compound values: "shipping street-address" → STREET_ADDRESS
 * - Section names: "section-billing tel" → PHONE
 * - Case variations
 *
 * Returns null if no mapping exists.
 */
export function lookupAutocomplete(rawValue: string | null): CanonicalFieldType | null {
  if (!rawValue) return null;

  const value = rawValue.toLowerCase().trim();
  if (value === '' || value === 'off' || value === 'on') return null;

  // Direct hit on the full value
  const directMatch = AUTOCOMPLETE_MAP[value];
  if (directMatch) return directMatch;

  // Autocomplete tokens can be space-separated with modifiers
  // e.g. "billing tel", "shipping street-address", "section-work email"
  const tokens = value.split(/\s+/);

  // Try matching from the last token backwards
  // (the meaningful field name is usually last)
  for (let i = tokens.length - 1; i >= 0; i--) {
    const token = tokens[i];
    if (token && AUTOCOMPLETE_MAP[token]) {
      return AUTOCOMPLETE_MAP[token];
    }
  }

  return null;
}
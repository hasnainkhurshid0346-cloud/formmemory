/**
 * FormContext
 *
 * A summary of the form as a whole, used for context-aware sensitivity decisions.
 *
 * A field's meaning can change based on other fields around it. "Expiry" on
 * its own might be graduation year. "Expiry" next to a credit card number is
 * card expiry — sensitive.
 *
 * FormContext must be built before any per-field policy decisions and passed
 * alongside each field into the SafetyEngine.
 */

import type { CanonicalFieldType, FieldClassification } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FormDangerZones {
  hasPaymentContext: boolean;
  hasPasswordContext: boolean;
  hasIdentityDocumentContext: boolean;
}

export interface FormContext {
  domain: string;
  fieldCount: number;
  dangerZones: FormDangerZones;
}

// ─── Builder ─────────────────────────────────────────────────────────────────

export function buildFormContext(
  classifications: FieldClassification[],
  domain: string
): FormContext {
  let hasPaymentContext = false;
  let hasPasswordContext = false;
  let hasIdentityDocumentContext = false;

  for (const c of classifications) {
    if (c.isSensitive) {
      const reasonText = c.reasons.map((r) => r.description.toLowerCase()).join(' ');

      if (
        reasonText.includes('password') ||
        reasonText.includes('passwd') ||
        reasonText.includes('pwd')
      ) {
        hasPasswordContext = true;
      }

      if (
        reasonText.includes('credit') ||
        reasonText.includes('card') ||
        reasonText.includes('cvv') ||
        reasonText.includes('cvc') ||
        reasonText.includes('cc-')
      ) {
        hasPaymentContext = true;
      }
    }

    if (isPaymentAdjacent(c.canonicalField)) {
      hasPaymentContext = true;
    }
    if (isIdentityDocument(c.canonicalField)) {
      hasIdentityDocumentContext = true;
    }
  }

  return {
    domain,
    fieldCount: classifications.length,
    dangerZones: {
      hasPaymentContext,
      hasPasswordContext,
      hasIdentityDocumentContext,
    },
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isPaymentAdjacent(_type: CanonicalFieldType | 'UNKNOWN'): boolean {
  // Currently no canonical types are payment-adjacent because we
  // deliberately do not have canonical types for card fields.
  // This function exists so future canonical types can plug in here.
  return false;
}

function isIdentityDocument(type: CanonicalFieldType | 'UNKNOWN'): boolean {
  return type === 'PASSPORT_NUMBER' || type === 'NATIONAL_ID';
}
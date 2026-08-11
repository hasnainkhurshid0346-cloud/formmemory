/**
 * SafetyPolicies
 *
 * WHAT: The per-operation rules that determine what is allowed.
 * WHY:  Different operations warrant different safety tolerances.
 *       Autofill and Learn are the most cautious. Sync inherits Learn's
 *       rules PLUS never allows anything sensitive to leave the device.
 * HOW:  Pure functions taking (descriptor, classification, context) →
 *       an allow/deny decision plus a reason.
 *
 * These policies do NOT run the actual detectors. They read the
 * evidence that detectors have already gathered (isSensitive flag,
 * canonicalField, autocomplete, label) and make policy decisions.
 */

import type { FieldClassification, FieldDescriptor } from '@formmemory/types';
import { getBlockedDomainReason, isBlockedDomain } from './BlockedDomains';
import type { FormContext } from './FormContext';

// ─── Types ────────────────────────────────────────────────────────────────────

export type SafetyOperation = 'learn' | 'autofill' | 'sync';

export interface SafetyDecision {
  allowed: boolean;
  /** Machine-readable reason code, useful for audit logs and metrics. */
  reasonCode: SafetyReasonCode;
  /** Human-readable reason for developer logs and future dashboard UI. */
  reasonMessage: string;
}

export type SafetyReasonCode =
  | 'ok'
  | 'field_is_sensitive'
  | 'field_type_unknown'
  | 'blocked_domain'
  | 'payment_context_ambiguous_field'
  | 'password_context_ambiguous_field'
  | 'identity_document_field'
  | 'invisible_field'
  | 'user_disabled_operation';

// ─── Policy Inputs ───────────────────────────────────────────────────────────

export interface PolicyInput {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  context: FormContext;
}

// ─── Core Rules Shared by All Operations ─────────────────────────────────────

/**
 * The universal rules that block ALL operations regardless of type.
 * If any of these fires, learn, autofill, and sync are all blocked.
 */
function coreBlockChecks(input: PolicyInput): SafetyDecision | null {
  const { descriptor, classification, context } = input;

  // Rule 1: Explicit sensitivity flag from detectors
  if (classification.isSensitive) {
    return {
      allowed: false,
      reasonCode: 'field_is_sensitive',
      reasonMessage: 'Field was flagged as sensitive by the detection layer',
    };
  }

  // Rule 2: Blocked domain
  if (isBlockedDomain(descriptor.domain)) {
    const matched = getBlockedDomainReason(descriptor.domain);
    return {
      allowed: false,
      reasonCode: 'blocked_domain',
      reasonMessage: `Domain matches built-in blocklist pattern "${matched}"`,
    };
  }

  // Rule 3: Payment context ambiguity
  // If the form has payment fields, treat ambiguous date/number/name
  // fields cautiously. This catches "Expiry" and "Name on Card" that
  // labeled themselves innocuously.
  if (context.dangerZones.hasPaymentContext && isAmbiguousInPaymentContext(input)) {
    return {
      allowed: false,
      reasonCode: 'payment_context_ambiguous_field',
      reasonMessage:
        'Field is ambiguous and the form contains payment fields — blocking as a precaution',
    };
  }

  // Rule 4: Identity document fields are never auto-processed
  // Users can add PASSPORT_NUMBER manually via the profile editor,
  // but we never learn or autofill them without explicit user intent
  // (a future stage will add per-field opt-in autofill for these).
  if (
    classification.canonicalField === 'PASSPORT_NUMBER' ||
    classification.canonicalField === 'NATIONAL_ID'
  ) {
    return {
      allowed: false,
      reasonCode: 'identity_document_field',
      reasonMessage: 'Identity document fields require explicit per-field opt-in',
    };
  }

  return null; // no core block fired
}

// ─── Per-Operation Policies ──────────────────────────────────────────────────

/**
 * Can we LEARN this field's value into the user's profile?
 * Strictest policy — must pass every check.
 */
export function shouldLearnPolicy(input: PolicyInput): SafetyDecision {
  const coreBlock = coreBlockChecks(input);
  if (coreBlock) return coreBlock;

  const { classification, descriptor } = input;

  // Do not learn from fields we cannot classify
  if (classification.canonicalField === 'UNKNOWN') {
    return {
      allowed: false,
      reasonCode: 'field_type_unknown',
      reasonMessage: 'Cannot learn a value if we do not know what field it belongs to',
    };
  }

  // Do not learn from invisible fields
  if (!descriptor.isVisible) {
    return {
      allowed: false,
      reasonCode: 'invisible_field',
      reasonMessage: 'Field is not visible — likely a honeypot or hidden state',
    };
  }

  return ok();
}

/**
 * Can we AUTOFILL this field with a stored value?
 * Slightly more lenient — we allow filling on ambiguous types the user
 * has already told us about, but never on sensitive ones.
 */
export function shouldAutofillPolicy(input: PolicyInput): SafetyDecision {
  const coreBlock = coreBlockChecks(input);
  if (coreBlock) return coreBlock;

  const { classification, descriptor } = input;

  // Do not autofill invisible fields — even if we have a value
  if (!descriptor.isVisible) {
    return {
      allowed: false,
      reasonCode: 'invisible_field',
      reasonMessage: 'Field is not visible',
    };
  }

  // Unknown fields never autofill
  if (classification.canonicalField === 'UNKNOWN') {
    return {
      allowed: false,
      reasonCode: 'field_type_unknown',
      reasonMessage: 'Cannot autofill an unrecognized field',
    };
  }

  return ok();
}

/**
 * Can we SYNC this field's value to the cloud?
 * Strictest policy — everything the Learn policy blocks, we also block.
 * When Stage 27 (sync) lands, additional encryption checks will layer here.
 */
export function shouldSyncPolicy(input: PolicyInput): SafetyDecision {
  // Sync inherits Learn's rules — if we would not learn it locally, we
  // would not sync it to the cloud either.
  return shouldLearnPolicy(input);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function ok(): SafetyDecision {
  return {
    allowed: true,
    reasonCode: 'ok',
    reasonMessage: 'Field passed all safety checks',
  };
}

/**
 * A field is "ambiguous in payment context" if it looks like something
 * that could plausibly be part of a checkout even if not explicitly labeled.
 *
 * Examples: any date field, any short number field, any "name" field
 * (since "Name on Card" is common), any postal code field
 * (billing ZIP is required for card verification).
 */
function isAmbiguousInPaymentContext(input: PolicyInput): boolean {
  const { descriptor, classification } = input;

  // Date fields when payment context exists
  if (descriptor.htmlType === 'date' || descriptor.htmlType === 'month') return true;

  // Short numeric-looking fields
  if (descriptor.htmlType === 'number') return true;

  // Any classification that is a name or postal code AND the form has payment context
  // is potentially "cardholder name" or "billing ZIP".
  const payment_adjacent_types: Array<typeof classification.canonicalField> = [
    'FIRST_NAME',
    'LAST_NAME',
    'FULL_NAME',
    'POSTAL_CODE',
    'STREET_ADDRESS',
  ];

  if (payment_adjacent_types.includes(classification.canonicalField)) {
    // Only block if the label ALSO suggests payment context
    const label = (descriptor.label ?? '').toLowerCase();
    const placeholder = (descriptor.placeholder ?? '').toLowerCase();
    const combined = label + ' ' + placeholder;

    if (
      combined.includes('card') ||
      combined.includes('billing') ||
      combined.includes('cardholder')
    ) {
      return true;
    }
  }

  return false;
}
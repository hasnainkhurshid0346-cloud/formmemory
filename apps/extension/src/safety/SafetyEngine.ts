/**
 * SafetyEngine
 *
 * WHAT: The centralized authority for whether an operation is safe.
 * WHY:  Sensitive data protection must not depend on every caller
 *       remembering to check. The Safety Engine is the ONE function
 *       that decides. All operations route through it.
 * HOW:  Delegates per-operation decisions to policies in SafetyPolicies.
 *       Adds developer logging when decisions block operations.
 *
 * DESIGN INVARIANTS:
 *   1. The SafetyEngine is stateless. Same inputs always produce same output.
 *   2. Any code touching field data must go through this engine.
 *   3. When adding a new operation (e.g., 'export', 'share'), add a new
 *      policy function and expose it as a new method on this class.
 *
 * USAGE:
 *   const engine = safetyEngine; // shared singleton
 *   const decision = engine.shouldAutofill({ descriptor, classification, context });
 *   if (!decision.allowed) {
 *     // Do not touch the field. Log the reason if needed.
 *     return;
 *   }
 */

import type { FieldClassification, FieldDescriptor } from '@formmemory/types';
import { createLogger } from '../shared/logger';
import type { FormContext } from './FormContext';
import {
  shouldAutofillPolicy,
  shouldLearnPolicy,
  shouldSyncPolicy,
  type SafetyDecision,
} from './SafetyPolicies';

const log = createLogger('Safety');

// ─── Engine Input ────────────────────────────────────────────────────────────

export interface SafetyEngineInput {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  context: FormContext;
}

// ─── Engine ──────────────────────────────────────────────────────────────────

export class SafetyEngine {
  /**
   * Can we learn (save) this field's current value into the user's profile?
   */
  shouldLearn(input: SafetyEngineInput): SafetyDecision {
    const decision = shouldLearnPolicy(input);
    this.logIfBlocked('learn', input, decision);
    return decision;
  }

  /**
   * Can we autofill this field with a stored profile value?
   */
  shouldAutofill(input: SafetyEngineInput): SafetyDecision {
    const decision = shouldAutofillPolicy(input);
    this.logIfBlocked('autofill', input, decision);
    return decision;
  }

  /**
   * Can we sync this field's value to Supabase?
   */
  shouldSync(input: SafetyEngineInput): SafetyDecision {
    const decision = shouldSyncPolicy(input);
    this.logIfBlocked('sync', input, decision);
    return decision;
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private logIfBlocked(
    operation: 'learn' | 'autofill' | 'sync',
    input: SafetyEngineInput,
    decision: SafetyDecision
  ): void {
    if (decision.allowed) return;

    // NEVER log the field's actual value. Only metadata.
    const fieldSignature =
      input.descriptor.label ??
      input.descriptor.htmlName ??
      input.descriptor.htmlId ??
      '(unnamed)';

    log.info(
      `Blocked ${operation.toUpperCase()} on "${fieldSignature}" ` +
        `(domain: ${input.descriptor.domain}) — ${decision.reasonCode}: ${decision.reasonMessage}`
    );
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────────

export const safetyEngine = new SafetyEngine();
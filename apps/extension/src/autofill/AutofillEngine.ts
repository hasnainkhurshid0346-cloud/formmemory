/**
 * AutofillEngine
 *
 * Fills many fields in a form using the ConfidenceEngine's decisions
 * and the FormDetector's descriptors.
 *
 * Delegates all safety decisions to the SafetyEngine as a final gate
 * before touching the DOM.
 */

import type { AutofillDecision, FieldDescriptor } from '@formmemory/types';
import type { FormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';
import { fillElement, type FillOutcome } from './DomFiller';
import { highlightFilledElement } from './FillHighlighter';

// ─── Types ────────────────────────────────────────────────────────────────────

export type FillReason =
  | 'filled'
  | 'skipped_action'
  | 'skipped_safety'
  | 'skipped_no_value'
  | 'failed_element_lookup'
  | 'failed_fill';

export interface FillItemResult {
  fieldDescriptorId: string;
  canonicalField: string;
  fieldLabel: string | null;
  reason: FillReason;
  safetyReasonCode?: string;
  fillOutcome?: FillOutcome;
}

export interface FillSummary {
  totalDecisions: number;
  filled: number;
  skipped: number;
  failed: number;
  items: FillItemResult[];
  startedAt: number;
  finishedAt: number;
}

export type FillMode = 'all' | 'autofill_only';

export interface FillInputPair {
  decision: AutofillDecision;
  descriptor: FieldDescriptor;
}

// ─── Engine ──────────────────────────────────────────────────────────────────

export class AutofillEngine {
  /**
   * Fill fields based on decisions and their descriptors.
   */
  fill(pairs: FillInputPair[], context: FormContext, mode: FillMode = 'all'): FillSummary {
    const startedAt = Date.now();
    const items: FillItemResult[] = [];

    for (const pair of pairs) {
      items.push(this.fillOne(pair, context, mode));
    }

    const filled = items.filter((i) => i.reason === 'filled').length;
    const failed = items.filter(
      (i) => i.reason === 'failed_element_lookup' || i.reason === 'failed_fill'
    ).length;
    const skipped = items.length - filled - failed;

    return {
      totalDecisions: items.length,
      filled,
      skipped,
      failed,
      items,
      startedAt,
      finishedAt: Date.now(),
    };
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private fillOne(pair: FillInputPair, context: FormContext, mode: FillMode): FillItemResult {
    const { decision, descriptor } = pair;
    const { fieldMatch, action } = decision;

    const base: Omit<FillItemResult, 'reason' | 'fillOutcome' | 'safetyReasonCode'> = {
      fieldDescriptorId: descriptor.id,
      canonicalField: String(fieldMatch.canonicalField),
      fieldLabel: descriptor.label,
    };

    // ── Action filter ──
    if (mode === 'autofill_only' && action !== 'autofill') {
      return { ...base, reason: 'skipped_action' };
    }
    if (mode === 'all' && action !== 'autofill' && action !== 'suggest') {
      return { ...base, reason: 'skipped_action' };
    }

    // ── Safety gate ──
    const safety = safetyEngine.shouldAutofill({
      descriptor,
      classification: fieldMatch.classification,
      context,
    });
    if (!safety.allowed) {
      return {
        ...base,
        reason: 'skipped_safety',
        safetyReasonCode: safety.reasonCode,
      };
    }

    // ── Must have a value ──
    if (!fieldMatch.matchedValue) {
      return { ...base, reason: 'skipped_no_value' };
    }

    // ── Element lookup ──
    let element: Element | null = null;
    try {
      element = document.querySelector(descriptor.selector);
    } catch {
      return { ...base, reason: 'failed_element_lookup' };
    }

    if (!element) {
      return { ...base, reason: 'failed_element_lookup' };
    }

    // ── Fill ──
    const outcome = fillElement(element, fieldMatch.matchedValue);

    if (!outcome.ok) {
      return { ...base, reason: 'failed_fill', fillOutcome: outcome };
    }

    // ── Highlight ──
    try {
      highlightFilledElement(element);
    } catch {
      // Highlighting is decorative — never let it fail the fill
    }

    return { ...base, reason: 'filled', fillOutcome: outcome };
  }
}
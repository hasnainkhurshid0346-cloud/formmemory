/**
 * AutofillEngine
 *
 * Fills many fields in a form using the ConfidenceEngine's decisions
 * and the FormDetector's descriptors.
 *
 * v2: Supports async AI-powered option matching for select/radio/checkbox.
 *     The sync fill() method still works for all text fields.
 *     The new fillWithAi() method adds AI fallback for option fields.
 */

import type { AutofillDecision, FieldDescriptor } from '@formmemory/types';
import type { FormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';
import { fillElement, fillElementAsync, type FillOutcome } from './DomFiller';
import { highlightFilledElement } from './FillHighlighter';
import { createLogger } from '../shared/logger';

const log = createLogger('Content');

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
   * Sync fill — fills all text fields instantly.
   * For select/radio/checkbox, uses fast local matching only.
   * No AI calls.
   */
  fill(
    pairs: FillInputPair[],
    context: FormContext,
    mode: FillMode = 'all'
  ): FillSummary {
    const startedAt = Date.now();
    const items: FillItemResult[] = [];

    for (const pair of pairs) {
      items.push(this.fillOneSync(pair, context, mode));
    }

    return this.buildSummary(items, startedAt);
  }

  /**
   * Async fill — same as fill() but with AI fallback for option fields.
   *
   * Flow:
   *   1. First pass: fill everything synchronously (text fields + sync option match)
   *   2. Second pass: for any 'no_matching_option' failures, retry with AI
   *   3. Return combined results
   *
   * This means text fields fill instantly. Only option fields that FAILED
   * local matching wait for AI — and even then, AI response is <500ms.
   */
  async fillWithAi(
    pairs: FillInputPair[],
    context: FormContext,
    mode: FillMode = 'all',
    aiEnabled: boolean = false
  ): Promise<FillSummary> {
    const startedAt = Date.now();
    const items: FillItemResult[] = [];

    // First pass: sync fill (covers all text fields + easy option matches)
    const syncResults: Array<{
      item: FillItemResult;
      pair: FillInputPair;
      element: Element | null;
    }> = [];

    for (const pair of pairs) {
      const item = this.fillOneSync(pair, context, mode);
      const element = this.findElement(pair.descriptor);
      syncResults.push({ item, pair, element });
      items.push(item);
    }

    // Second pass: AI retry for failed option matches (if AI enabled)
    if (aiEnabled) {
      const aiRetries: Promise<void>[] = [];

      for (let i = 0; i < syncResults.length; i++) {
        const { item, pair, element } = syncResults[i]!;

        // Only retry option-match failures
        if (
          item.reason !== 'failed_fill' ||
          !item.fillOutcome ||
          item.fillOutcome.ok ||
          item.fillOutcome.reason !== 'no_matching_option'
        ) {
          continue;
        }

        if (!element || !pair.decision.fieldMatch.matchedValue) continue;

        const fieldLabel = pair.descriptor.label ?? pair.descriptor.htmlName ?? '';
        const value = pair.decision.fieldMatch.matchedValue;

        aiRetries.push(
          (async () => {
            try {
              const aiOutcome = await fillElementAsync(
                element,
                value,
                fieldLabel,
                true
              );

              if (aiOutcome.ok) {
                // Update the item in-place
                items[i] = {
                  ...item,
                  reason: 'filled',
                  fillOutcome: aiOutcome,
                };

                try {
                  highlightFilledElement(element);
                } catch {
                  // decorative
                }

                log.info(
                  `AI filled option field: "${fieldLabel}" with "${value}" ` +
                    `(strategy: ${aiOutcome.strategy ?? 'ai'})`
                );
              }
            } catch (err) {
              log.warn(`AI fill failed for "${fieldLabel}":`, err);
            }
          })()
        );
      }

      // Wait for all AI retries (max ~500ms each, parallel)
      if (aiRetries.length > 0) {
        log.info(`Running ${aiRetries.length} AI option matches…`);
        await Promise.allSettled(aiRetries);
      }
    }

    return this.buildSummary(items, startedAt);
  }

  // ─── Internal: Sync Fill One ─────────────────────────────────────────────

  private fillOneSync(
    pair: FillInputPair,
    context: FormContext,
    mode: FillMode
  ): FillItemResult {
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
    const element = this.findElement(descriptor);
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
      // Highlighting is decorative
    }

    return { ...base, reason: 'filled', fillOutcome: outcome };
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private findElement(descriptor: FieldDescriptor): Element | null {
    try {
      return document.querySelector(descriptor.selector);
    } catch {
      return null;
    }
  }

  private buildSummary(items: FillItemResult[], startedAt: number): FillSummary {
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
}
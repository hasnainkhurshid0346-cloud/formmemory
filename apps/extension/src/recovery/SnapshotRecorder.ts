/**
 * SnapshotRecorder
 *
 * Captures the current values from live form fields and sends them
 * to the background for storage as a FormSession.
 *
 * Uses the Safety Engine to gate each field. Only fields that pass
 * shouldLearn get captured. Debounced to avoid spam, but supports
 * an immediate flush for beforeunload scenarios.
 */

import type { FieldClassification, FieldDescriptor } from '@formmemory/types';
import { safetyEngine } from '../safety/SafetyEngine';
import type { FormContext } from '../safety/FormContext';
import { createLogger } from '../shared/logger';

const log = createLogger('Recovery');

const DEBOUNCE_MS = 500;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SnapshotFieldCandidate {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  currentValue: string;
}

export interface SnapshotRecorderOptions {
  onCapture: (payload: {
    domain: string;
    url: string;
    formIdentifier: string;
    fields: Array<{
      selector: string;
      canonicalField: FieldClassification['canonicalField'] | null;
      value: string;
    }>;
  }) => Promise<void>;
}

// ─── Recorder ────────────────────────────────────────────────────────────────

export class SnapshotRecorder {
  private debounceTimer: number | null = null;
  private pendingContext: FormContext | null = null;
  private pendingFingerprint: string | null = null;
  private pendingCandidates: SnapshotFieldCandidate[] = [];

  constructor(private options: SnapshotRecorderOptions) {
    this.installBeforeUnloadFlush();
  }

  /**
   * Request a snapshot capture. Debounces multiple calls so we do not
   * spam the background worker on every keystroke or reflow.
   */
  scheduleCapture(params: {
    context: FormContext;
    formIdentifier: string;
    candidates: SnapshotFieldCandidate[];
  }): void {
    this.pendingContext = params.context;
    this.pendingFingerprint = params.formIdentifier;
    this.pendingCandidates = params.candidates;

    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      void this.flush('debounce');
    }, DEBOUNCE_MS);
  }

  /**
   * Immediately flush any pending capture. Used on beforeunload so we
   * do not lose data if the user navigates away or reloads before the
   * debounce fires.
   */
  flushNow(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    void this.flush('flush_now');
  }

  cancel(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.pendingCandidates = [];
    this.pendingContext = null;
    this.pendingFingerprint = null;
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  /**
   * Install a beforeunload listener so we flush pending snapshots
   * before the page navigates away.
   */
  private installBeforeUnloadFlush(): void {
    window.addEventListener('beforeunload', () => {
      this.flushNow();
    });

    // pagehide is more reliable than beforeunload on modern browsers
    window.addEventListener('pagehide', () => {
      this.flushNow();
    });
  }

  private async flush(reason: 'debounce' | 'flush_now'): Promise<void> {
    if (!this.pendingContext || !this.pendingFingerprint) {
      log.info(`Skipping snapshot flush (${reason}): no pending state`);
      return;
    }
    if (this.pendingCandidates.length === 0) {
      log.info(`Skipping snapshot flush (${reason}): no candidates`);
      return;
    }

    const safeFields: Array<{
      selector: string;
      canonicalField: FieldClassification['canonicalField'] | null;
      value: string;
    }> = [];

    let emptyValueSkipped = 0;
    let safetyBlockedSkipped = 0;

    for (const candidate of this.pendingCandidates) {
      const { descriptor, classification, currentValue } = candidate;

      if (!currentValue || currentValue.trim().length === 0) {
        emptyValueSkipped++;
        continue;
      }

      const decision = safetyEngine.shouldLearn({
        descriptor,
        classification,
        context: this.pendingContext,
      });

      if (!decision.allowed) {
        safetyBlockedSkipped++;
        continue;
      }

      safeFields.push({
        selector: descriptor.selector,
        canonicalField:
          classification.canonicalField === 'UNKNOWN' ? null : classification.canonicalField,
        value: currentValue,
      });
    }

    if (safeFields.length === 0) {
      log.info(
        `Snapshot flush (${reason}) had nothing safe to save — ` +
          `${emptyValueSkipped} empty, ${safetyBlockedSkipped} blocked by safety`
      );
      return;
    }

    try {
      await this.options.onCapture({
        domain: this.pendingContext.domain,
        url: window.location.href,
        formIdentifier: this.pendingFingerprint,
        fields: safeFields,
      });
      log.info(
        `Snapshot flush (${reason}) saved ${safeFields.length} safe fields ` +
          `(skipped ${emptyValueSkipped} empty, ${safetyBlockedSkipped} unsafe)`
      );
    } catch (error) {
      log.warn('Snapshot capture failed:', error);
    }
  }
}
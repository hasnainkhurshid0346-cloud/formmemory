/**
 * LearningEngine
 *
 * WHAT: Orchestrates the "detect new value → check safety → check novelty →
 *       check rejection memory → queue for batch review → save on approval" flow.
 * WHY:  This is the single entry point for turning user typing into
 *       new profile data.
 *
 * ARCHITECTURE (Fyllo v2 — Batch Learning):
 *
 * Old: Each qualifying field showed its own popup on blur.
 * New: Qualifying fields are silently queued in the BatchLearningQueue.
 *      One consolidated prompt appears when the user finishes filling
 *      (form submit, page navigation, or idle timeout).
 *
 * This engine now ONLY populates the queue. The queue → prompt lifecycle
 * is managed by BatchTriggerDetector + BatchLearningPrompt (wired in
 * content/index.ts).
 */

import type {
  CanonicalFieldType,
  FieldClassification,
  FieldDescriptor,
  UserProfile,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';
import { aliasManager } from './AliasManager';
import { batchLearningQueue } from './BatchLearningQueue';
import type { BatchTriggerDetector } from './BatchTriggerDetector';
import type { FormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';
import { createLogger } from '../shared/logger';
import { FieldWatcher } from './FieldWatcher';
import { noveltyChecker } from './NoveltyChecker';
import { rejectionMemory } from './RejectionMemory';

const log = createLogger('Learning');

const DEBOUNCE_MS = 500;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LearningEngineOptions {
  /**
   * Called when the batch prompt saves a set of entries.
   * The content script wires this to the SAVE_LEARNED_VALUE message.
   */
  onSaveApproved: (input: {
    canonicalField: CanonicalFieldType;
    value: string;
    label: string | null;
    fieldLabel: string | null;
  }) => Promise<void>;

  /**
   * The trigger detector responsible for deciding when to show the
   * batch prompt. LearningEngine notifies it every time it queues
   * a new entry (so it can reset its idle timer).
   */
  batchTrigger: BatchTriggerDetector;
}

interface CurrentState {
  descriptors: FieldDescriptor[];
  classifications: FieldClassification[];
  context: FormContext;
  profile: UserProfile | null;
  enabled: boolean;
}

// ─── Engine ──────────────────────────────────────────────────────────────────

export class LearningEngine {
  private watcher: FieldWatcher;
  private state: CurrentState = {
    descriptors: [],
    classifications: [],
    context: {
      domain: '',
      fieldCount: 0,
      dangerZones: {
        hasPaymentContext: false,
        hasPasswordContext: false,
        hasIdentityDocumentContext: false,
      },
    },
    profile: null,
    enabled: true,
  };
  private debounceTimers = new Map<string, number>();

  constructor(private options: LearningEngineOptions) {
    this.watcher = new FieldWatcher({
      onFieldBlurred: (id, value) => {
        this.handleBlur(id, value);
      },
    });
  }

  /**
   * Update the engine's knowledge of the current form.
   * Call this whenever the content script's pipeline reprocesses fields.
   */
  updateFormState(state: {
    descriptors: FieldDescriptor[];
    classifications: FieldClassification[];
    context: FormContext;
  }): void {
    this.state.descriptors = state.descriptors;
    this.state.classifications = state.classifications;
    this.state.context = state.context;

    this.watcher.watch(state.descriptors);
  }

  /**
   * Update the current profile snapshot.
   */
  updateProfile(profile: UserProfile | null): void {
    this.state.profile = profile;
  }

  /**
   * Enable or disable learning entirely.
   */
  setEnabled(enabled: boolean): void {
    this.state.enabled = enabled;
    if (!enabled) {
      this.watcher.stop();
      batchLearningQueue.clear();
    } else {
      this.watcher.watch(this.state.descriptors);
    }
  }

  /**
   * Expose the save-approved callback so the batch prompt (wired in
   * content/index.ts) can invoke it for each entry when the user
   * clicks "Save all".
   */
  async saveEntry(input: {
    canonicalField: CanonicalFieldType;
    value: string;
    label: string | null;
    fieldLabel: string | null;
    fieldDescriptorLabel: string | null;
  }): Promise<void> {
    await this.options.onSaveApproved({
      canonicalField: input.canonicalField,
      value: input.value,
      label: input.label,
      fieldLabel: input.fieldLabel,
    });

    // Also try to record a learned alias for the label used on this field
    await aliasManager.maybeRecordAlias({
      label: input.fieldDescriptorLabel,
      canonicalField: input.canonicalField,
    });
  }

  /**
   * Stop everything.
   */
  stop(): void {
    this.watcher.stop();
    for (const timer of this.debounceTimers.values()) window.clearTimeout(timer);
    this.debounceTimers.clear();
    batchLearningQueue.clear();
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private handleBlur(descriptorId: string, currentValue: string): void {
    if (!this.state.enabled) return;

    // Debounce per field — if the user tabs back and forth quickly,
    // wait until they settle
    const existing = this.debounceTimers.get(descriptorId);
    if (existing) window.clearTimeout(existing);

    const timer = window.setTimeout(() => {
      this.debounceTimers.delete(descriptorId);
      void this.evaluateBlur(descriptorId, currentValue);
    }, DEBOUNCE_MS);

    this.debounceTimers.set(descriptorId, timer);
  }

  /**
 * Flush all pending debounce timers immediately.
 * Called by the BatchTriggerDetector right before showing the prompt,
 * so all recently-blurred fields are processed before the user sees
 * the batch save dialog.
 */
flushPendingDebounces(): void {
  // Collect all pending field IDs + their current DOM values
  const pending = new Map<string, string>();

  for (const descriptorId of this.debounceTimers.keys()) {
    // Find the descriptor to read its current value from the DOM
    const descriptor = this.state.descriptors.find((d) => d.id === descriptorId);
    if (!descriptor) continue;

    let currentValue = '';
    try {
      const element = document.querySelector(descriptor.selector);
      if (element instanceof HTMLInputElement) currentValue = element.value;
      else if (element instanceof HTMLTextAreaElement) currentValue = element.value;
      else if (element instanceof HTMLSelectElement) {
        const option = element.options[element.selectedIndex];
        currentValue = option?.text ?? element.value;
      }
    } catch {
      continue;
    }

    if (currentValue.trim()) {
      pending.set(descriptorId, currentValue);
    }
  }

  // Clear all timers
  for (const timer of this.debounceTimers.values()) {
    window.clearTimeout(timer);
  }
  this.debounceTimers.clear();

  // Process all pending evaluations immediately
  for (const [descriptorId, value] of pending) {
    void this.evaluateBlur(descriptorId, value);
  }
}

  private async evaluateBlur(descriptorId: string, typedValue: string): Promise<void> {
    // Look up the descriptor and classification
    const descriptorIndex = this.state.descriptors.findIndex((d) => d.id === descriptorId);
    if (descriptorIndex === -1) return;

    const descriptor = this.state.descriptors[descriptorIndex]!;
    const classification = this.state.classifications[descriptorIndex];
    if (!classification) return;

    // Empty values are noise — never queue
    if (!typedValue || typedValue.trim().length === 0) return;

    // Safety gate — this is the authoritative check
    const safety = safetyEngine.shouldLearn({
      descriptor,
      classification,
      context: this.state.context,
    });
    if (!safety.allowed) {
      log.info(
        `Safety blocked learning for "${descriptor.label ?? 'unnamed'}" — ${safety.reasonCode}`
      );
      return;
    }

    // Classification must be a known canonical type
    if (classification.canonicalField === 'UNKNOWN') return;

    // Novelty check
    const novelty = noveltyChecker.check({
      typedValue,
      canonicalField: classification.canonicalField,
      profile: this.state.profile,
    });
    if (!novelty.isNovel) {
      log.info(
        `Value already stored for ${classification.canonicalField} — not queueing`
      );
      return;
    }

    // Rejection memory check
    const rejected = await rejectionMemory.isRejected({
      domain: descriptor.domain,
      value: typedValue,
      canonicalField: classification.canonicalField,
    });
    if (rejected) {
      log.info(
        `User previously rejected this value on ${descriptor.domain} — not queueing`
      );
      return;
    }

    // All checks passed. Queue for batch review.
    this.queueForBatch({ descriptor, classification, typedValue });
  }

  private queueForBatch(params: {
    descriptor: FieldDescriptor;
    classification: FieldClassification;
    typedValue: string;
  }): void {
    const { descriptor, classification, typedValue } = params;

    const canonicalLabel =
      CANONICAL_FIELD_LABELS[classification.canonicalField as CanonicalFieldType] ??
      String(classification.canonicalField);

    log.info(
      `Queued ${classification.canonicalField} for batch review on ${descriptor.domain}`
    );

    batchLearningQueue.upsert({
      fieldId: descriptor.id,
      canonicalField: classification.canonicalField as CanonicalFieldType,
      fieldLabel: canonicalLabel,
      value: typedValue,
      label: null,
      descriptor,
    });

    // Poke the trigger detector so its idle timer resets
    this.options.batchTrigger.onQueueActivity();
  }
}
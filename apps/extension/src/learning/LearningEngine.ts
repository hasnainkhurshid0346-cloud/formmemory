/**
 * LearningEngine
 *
 * WHAT: Orchestrates the "detect new value → check safety → check novelty →
 *       check rejection memory → show prompt → save on approval" flow.
 * WHY:  This is the single entry point for turning user typing into
 *       new profile data.
 * HOW:  Uses FieldWatcher for blur signals, SafetyEngine for gating,
 *       NoveltyChecker for duplicate detection, RejectionMemory for
 *       "not now" respect, and LearningPrompt for the UI.
 */

import type {
  CanonicalFieldType,
  FieldClassification,
  FieldDescriptor,
  UserProfile,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';
import { aliasManager } from './AliasManager';
import type { FormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';
import { createLogger } from '../shared/logger';
import { FieldWatcher } from './FieldWatcher';
import { showLearningPrompt } from './LearningPrompt';
import { noveltyChecker } from './NoveltyChecker';
import { rejectionMemory } from './RejectionMemory';

const log = createLogger('Learning');

const DEBOUNCE_MS = 500;

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LearningEngineOptions {
  /** Called when the user approves saving a value. */
  onSaveApproved: (input: {
    canonicalField: CanonicalFieldType;
    value: string;
    label: string | null;
    fieldLabel: string | null;
  }) => Promise<void>;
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
    } else {
      this.watcher.watch(this.state.descriptors);
    }
  }

  /**
   * Stop everything.
   */
  stop(): void {
    this.watcher.stop();
    for (const timer of this.debounceTimers.values()) window.clearTimeout(timer);
    this.debounceTimers.clear();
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

  private async evaluateBlur(descriptorId: string, typedValue: string): Promise<void> {
    // Look up the descriptor and classification
    const descriptorIndex = this.state.descriptors.findIndex((d) => d.id === descriptorId);
    if (descriptorIndex === -1) return;

    const descriptor = this.state.descriptors[descriptorIndex]!;
    const classification = this.state.classifications[descriptorIndex];
    if (!classification) return;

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
      log.info(`Value already stored for ${classification.canonicalField} — skipping prompt`);
      return;
    }

    // Rejection memory check
    const rejected = await rejectionMemory.isRejected({
      domain: descriptor.domain,
      value: typedValue,
      canonicalField: classification.canonicalField,
    });
    if (rejected) {
      log.info(`User previously rejected this value on ${descriptor.domain} — skipping prompt`);
      return;
    }

    // All checks passed. Show the prompt.
    this.showPrompt({ descriptor, classification, typedValue });
  }

  private showPrompt(params: {
    descriptor: FieldDescriptor;
    classification: FieldClassification;
    typedValue: string;
  }): void {
    const { descriptor, classification, typedValue } = params;

    const canonicalLabel =
      CANONICAL_FIELD_LABELS[classification.canonicalField as CanonicalFieldType] ??
      String(classification.canonicalField);

    log.info(
      `Showing learning prompt for ${classification.canonicalField} on ${descriptor.domain}`
    );

    showLearningPrompt({
      fieldLabel: descriptor.label ?? descriptor.htmlName ?? 'this field',
      canonicalFieldLabel: canonicalLabel,
      value: typedValue,
           onSave: () => {
        // Fire the actual save asynchronously
        void (async () => {
          await this.options.onSaveApproved({
            canonicalField: classification.canonicalField as CanonicalFieldType,
            value: typedValue,
            label: null,
            fieldLabel: descriptor.label,
          });

          // Also try to record a learned alias for the label used on this field
          await aliasManager.maybeRecordAlias({
            label: descriptor.label,
            canonicalField: classification.canonicalField as CanonicalFieldType,
          });
        })();
      },
      onDismiss: () => {
        void rejectionMemory.record({
          domain: descriptor.domain,
          value: typedValue,
          canonicalField: classification.canonicalField,
        });
      },
    });
  }
}
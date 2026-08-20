/**
 * FieldIntelligenceEngine
 *
 * The main orchestrator for field classification.
 * Runs the field through all 8 classification levels, collects signals,
 * and combines them into a final FieldClassification.
 *
 * Level 8 is async (calls AI) so we now have both classify() (sync)
 * and classifyWithAi() (async). Content script uses classifyWithAi
 * for fields that come out low-confidence from sync classification.
 */

import type { FieldClassification, FieldDescriptor } from '@formmemory/types';
import { combineSignals, type LevelSignal } from './ClassificationCombiner';
import { classifyByHtmlSemantics } from './levels/Level1HtmlSemantics';
import { classifyByAutocomplete } from './levels/Level2Autocomplete';
import { classifyByKnownPatterns } from './levels/Level3KnownPatterns';
import { classifyByFuzzyNameMatch } from './levels/Level4FuzzyNameMatch';
import { classifyByLabelAnalysis } from './levels/Level5LabelAnalysis';
import { classifyByContext } from './levels/Level6ContextAnalysis';
import {
  classifyByLearnedAliases,
  emptyLearnedDataSnapshot,
  type LearnedDataSnapshot,
} from './levels/Level7LearnedAliases';
import { classifyByAi } from './levels/Level8AiClassifier';
import { isSensitiveAutocomplete } from '../detection/taxonomy';

// Confidence threshold below which we consider a field "unclear"
// and worth calling AI to help resolve.
const AI_TRIGGER_THRESHOLD = 0.5;

export class FieldIntelligenceEngine {
  private learnedData: LearnedDataSnapshot = emptyLearnedDataSnapshot();
  private aiEnabled = false;

  setLearnedData(snapshot: LearnedDataSnapshot): void {
    this.learnedData = snapshot;
  }

  setAiEnabled(enabled: boolean): void {
    this.aiEnabled = enabled;
  }

  isAiEnabled(): boolean {
    return this.aiEnabled;
  }

  /**
   * Classify a single field synchronously (Levels 1-7 only).
   */
  classify(descriptor: FieldDescriptor): FieldClassification {
    const sensitiveByAutocomplete = isSensitiveAutocomplete(descriptor.autocomplete);
    const isSensitive = descriptor.isSensitive || sensitiveByAutocomplete;

    const signals = this.runLevels1Through7(descriptor);

    return combineSignals({
      fieldDescriptorId: descriptor.id,
      isSensitive,
      signals,
    });
  }

  /**
   * Classify multiple fields synchronously (Levels 1-7).
   */
  classifyBatch(descriptors: FieldDescriptor[]): FieldClassification[] {
    return descriptors.map((d) => this.classify(d));
  }

  /**
   * Classify a batch and, for any low-confidence non-sensitive fields,
   * try Level 8 AI classification to improve the result.
   *
   * Returns the final classifications after AI enhancement.
   */
  async classifyBatchWithAi(
    descriptors: FieldDescriptor[]
  ): Promise<FieldClassification[]> {
    // First pass: sync classification
    const initial = this.classifyBatch(descriptors);

    // If AI disabled, return initial
    if (!this.aiEnabled) return initial;

    // Identify fields that need AI help
    const needsAi: number[] = [];
    initial.forEach((classification, index) => {
      const descriptor = descriptors[index]!;
      const isUnclear =
        classification.canonicalField === 'UNKNOWN' ||
        classification.confidence < AI_TRIGGER_THRESHOLD;
      const isEligible = !classification.isSensitive;

      if (isUnclear && isEligible) {
        needsAi.push(index);
      }
    });

    if (needsAi.length === 0) return initial;

    // Run AI classification in parallel (up to 10 concurrent)
    const aiResults = await Promise.all(
      needsAi.map(async (index) => {
        const descriptor = descriptors[index]!;
        try {
          const aiSignal = await classifyByAi(descriptor, this.aiEnabled);
          return { index, aiSignal };
        } catch {
          return { index, aiSignal: null };
        }
      })
    );

    // Merge AI results back into classifications
    const enhanced = [...initial];
    for (const { index, aiSignal } of aiResults) {
      if (!aiSignal) continue;

      const descriptor = descriptors[index]!;
      const sensitiveByAutocomplete = isSensitiveAutocomplete(descriptor.autocomplete);
      const isSensitive = descriptor.isSensitive || sensitiveByAutocomplete;

      // Re-run combiner with Level 8 signal added
      const signals = this.runLevels1Through7(descriptor);
      signals.push(aiSignal);

      enhanced[index] = combineSignals({
        fieldDescriptorId: descriptor.id,
        isSensitive,
        signals,
      });
    }

    return enhanced;
  }

  // ─── Internal ───────────────────────────────────────────────────────

  private runLevels1Through7(descriptor: FieldDescriptor): LevelSignal[] {
    const signals: LevelSignal[] = [];

    const level1 = classifyByHtmlSemantics(descriptor);
    if (level1) signals.push(level1);

    const level2 = classifyByAutocomplete(descriptor);
    if (level2) signals.push(level2);

    signals.push(...classifyByKnownPatterns(descriptor));

    if (!this.hasHighConfidence(signals)) {
      const level4 = classifyByFuzzyNameMatch(descriptor);
      if (level4) signals.push(level4);
    }

    signals.push(...classifyByLabelAnalysis(descriptor));

    if (signals.length > 0) {
      const contextSignals = classifyByContext(descriptor);
      const existingFields = new Set(signals.map((s) => s.canonicalField));
      for (const ctxSignal of contextSignals) {
        if (existingFields.has(ctxSignal.canonicalField)) {
          signals.push(ctxSignal);
        }
      }
    }

    signals.push(...classifyByLearnedAliases(descriptor, this.learnedData));

    return signals;
  }

  private hasHighConfidence(signals: LevelSignal[]): boolean {
    return signals.some((s) => s.confidence >= 0.95);
  }
}
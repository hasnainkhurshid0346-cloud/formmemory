/**
 * FieldIntelligenceEngine
 *
 * The main orchestrator for field classification.
 * Runs the field through all 7 classification levels, collects signals,
 * and combines them into a final FieldClassification.
 *
 * Level 7 uses a snapshot of the user's learned data (corrections + aliases).
 * The content script fetches this via GET_LEARNED_DATA and installs it via
 * setLearnedData(). When the background broadcasts LEARNED_DATA_UPDATED,
 * the content script refetches and reprocesses.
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
import { isSensitiveAutocomplete } from '../detection/taxonomy';

export class FieldIntelligenceEngine {
  private learnedData: LearnedDataSnapshot = emptyLearnedDataSnapshot();
  
  /**
   * Update the learned-data snapshot used by Level 7.
   * Called by the content script after fetching from the background worker.
   */

   setLearnedData(snapshot: LearnedDataSnapshot): void {
    this.learnedData = snapshot;
  }

  /**
   * Classify a single field.
   */
  classify(descriptor: FieldDescriptor): FieldClassification {
    const sensitiveByAutocomplete = isSensitiveAutocomplete(descriptor.autocomplete);
    const isSensitive = descriptor.isSensitive || sensitiveByAutocomplete;

    const signals: LevelSignal[] = [];

    // ── Level 1: HTML type ──
    const level1 = classifyByHtmlSemantics(descriptor);
    if (level1) signals.push(level1);

    // ── Level 2: Autocomplete ──
    const level2 = classifyByAutocomplete(descriptor);
    if (level2) signals.push(level2);

    // ── Level 3: Known patterns (name / id) ──
    signals.push(...classifyByKnownPatterns(descriptor));

    // ── Level 4: Fuzzy name matching (only if not already high confidence) ──
    if (!this.hasHighConfidence(signals)) {
      const level4 = classifyByFuzzyNameMatch(descriptor);
      if (level4) signals.push(level4);
    }

    // ── Level 5: Label analysis ──
    signals.push(...classifyByLabelAnalysis(descriptor));

    // ── Level 6: Context boost ──
    if (signals.length > 0) {
      const contextSignals = classifyByContext(descriptor);
      const existingFields = new Set(signals.map((s) => s.canonicalField));
      for (const ctxSignal of contextSignals) {
        if (existingFields.has(ctxSignal.canonicalField)) {
          signals.push(ctxSignal);
        }
      }
    }

    // ── Level 7: Learned aliases and corrections ──
        signals.push(...classifyByLearnedAliases(descriptor, this.learnedData));

    return combineSignals({
      fieldDescriptorId: descriptor.id,
      isSensitive,
      signals,
    });
  }

  /**
   * Classify multiple fields at once.
   */
  classifyBatch(descriptors: FieldDescriptor[]): FieldClassification[] {
    return descriptors.map((d) => this.classify(d));
  }

  // ─── Helpers ───────────────────────────────────────────────────────────

  private hasHighConfidence(signals: LevelSignal[]): boolean {
    return signals.some((s) => s.confidence >= 0.95);
  }
}
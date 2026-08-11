/**
 * MatchingEngine
 *
 * Given a FieldClassification and a UserProfile, returns a MatchResult
 * containing the value we would suggest for that field.
 *
 * Delegates all safety decisions to the SafetyEngine.
 */

import type {
  FieldClassification,
  FieldDescriptor,
  FieldMatch,
  ProfileField,
  ProfileFieldValue,
  UserProfile,
} from '@formmemory/types';
import type { FormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';
import { selectValue } from './ValueSelector';

// ─── Engine Input ────────────────────────────────────────────────────────────

export interface MatchInput {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  profile: UserProfile | null;
  context: FormContext;
}

// ─── Engine Result ───────────────────────────────────────────────────────────

export interface MatchResult {
  matchedValue: string | null;
  selectionReason: string;
  alternativeValues: ProfileFieldValue[];
  source: FieldMatch['source'];
}

// ─── Engine ──────────────────────────────────────────────────────────────────

export class MatchingEngine {
  /**
   * Match a single classification against the given profile.
   */
  match(input: MatchInput): MatchResult {
    const { descriptor, classification, profile, context } = input;

    // ── Safety gate ──
    // The SafetyEngine is authoritative. If it says no, we skip regardless
    // of everything else.
    const safety = safetyEngine.shouldAutofill({ descriptor, classification, context });
    if (!safety.allowed) {
      return this.noMatch(`Safety blocked: ${safety.reasonMessage}`);
    }

    // ── Unknown fields ──
    if (classification.canonicalField === 'UNKNOWN') {
      return this.noMatch('Field type is unknown — nothing to match');
    }

    // ── No profile loaded ──
    if (!profile) {
      return this.noMatch('No active profile loaded yet');
    }

    // ── Find candidates ──
    const candidates = profile.fields.filter(
      (f) => f.canonicalField === classification.canonicalField
    );

    // ── Select one ──
    const selection = selectValue(candidates);

    if (!selection.selected) {
      return this.noMatch(`No ${classification.canonicalField} value stored yet`);
    }

    return {
      matchedValue: selection.selected.value,
      selectionReason: selection.reason,
      alternativeValues: selection.alternatives.map((alt) => this.toValueSummary(alt)),
      source: 'profile',
    };
  }

  /**
   * Batch match many classifications against one profile.
   */
  matchBatch(
    descriptors: FieldDescriptor[],
    classifications: FieldClassification[],
    profile: UserProfile | null,
    context: FormContext
  ): MatchResult[] {
    return classifications.map((classification, i) => {
      const descriptor = descriptors[i];
      if (!descriptor) {
        return {
          matchedValue: null,
          selectionReason: 'Missing descriptor for classification',
          alternativeValues: [],
          source: 'none' as const,
        };
      }
      return this.match({ descriptor, classification, profile, context });
    });
  }

  // ─── Internal helpers ────────────────────────────────────────────────────

  private noMatch(reason: string): MatchResult {
    return {
      matchedValue: null,
      selectionReason: reason,
      alternativeValues: [],
      source: 'none',
    };
  }

  private toValueSummary(field: ProfileField): ProfileFieldValue {
    return {
      profileFieldId: field.id,
      canonicalField: field.canonicalField,
      value: field.value,
      label: field.label,
      isPreferred: field.isPreferred,
    };
  }
}
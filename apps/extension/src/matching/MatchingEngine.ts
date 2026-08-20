/**
 * MatchingEngine
 *
 * Matches classified fields against stored user profile data.
 * Includes canonical fallbacks (e.g., CURRENT_JOB_TITLE <-> JOB_TITLE, CURRENT_COMPANY <-> COMPANY).
 */

import type {
  CanonicalFieldType,
  FieldClassification,
  FieldDescriptor,
  ProfileField,
  UserProfile,
} from "@formmemory/types";
import type { FormContext } from "../safety/FormContext";

export interface FieldMatchResult {
  matchedValue: string | null;
  selectionReason: string;
  source: "profile" | "session" | "none";
}

// ─── Canonical Fallbacks ──────────────────────────────────────────────────────
// If a field is classified as KEY, check these profile fields in priority order.

const CANONICAL_FALLBACKS: Partial<Record<CanonicalFieldType, CanonicalFieldType[]>> = {
  // Job Title
  JOB_TITLE: ['CURRENT_JOB_TITLE', 'JOB_TITLE', 'PREVIOUS_JOB_TITLE_1'],
  CURRENT_JOB_TITLE: ['CURRENT_JOB_TITLE', 'JOB_TITLE'],

  // Company
  COMPANY: ['CURRENT_COMPANY', 'COMPANY', 'PREVIOUS_COMPANY_1'],
  CURRENT_COMPANY: ['CURRENT_COMPANY', 'COMPANY'],

  // Dates
  CURRENT_JOB_START_DATE: ['CURRENT_JOB_START_DATE', 'EMPLOYMENT_START_DATE'],
  CURRENT_JOB_END_DATE: ['CURRENT_JOB_END_DATE', 'EMPLOYMENT_END_DATE'],
  EMPLOYMENT_START_DATE: ['CURRENT_JOB_START_DATE', 'EMPLOYMENT_START_DATE'],
  EMPLOYMENT_END_DATE: ['CURRENT_JOB_END_DATE', 'EMPLOYMENT_END_DATE'],

  // Websites & Links
  WEBSITE: ['PERSONAL_WEBSITE', 'PORTFOLIO_URL', 'WEBSITE'],
  PERSONAL_WEBSITE: ['PERSONAL_WEBSITE', 'PORTFOLIO_URL', 'WEBSITE'],
  PORTFOLIO_URL: ['PORTFOLIO_URL', 'PERSONAL_WEBSITE', 'WEBSITE'],

  // Salary
  SALARY_EXPECTATION: ['SALARY_EXPECTATION', 'SALARY_EXPECTATION_MIN', 'CURRENT_SALARY'],

  // Cover Letter
  COVER_LETTER_TEXT: ['COVER_LETTER_TEXT', 'WHY_INTERESTED_IN_ROLE', 'WHY_INTERESTED_IN_COMPANY'],
};

export class MatchingEngine {
  matchBatch(
    descriptors: FieldDescriptor[],
    classifications: FieldClassification[],
    profile: UserProfile | null,
    context: FormContext,
  ): FieldMatchResult[] {
    return descriptors.map((descriptor, i) => {
      const classification = classifications[i];
      if (!classification) {
        return {
          matchedValue: null,
          selectionReason: "No classification available",
          source: "none",
        };
      }

      return this.matchField(descriptor, classification, profile, context);
    });
  }

  matchField(
    _descriptor: FieldDescriptor,
    classification: FieldClassification,
    profile: UserProfile | null,
    _context: FormContext,
  ): FieldMatchResult {
    if (!profile || profile.fields.length === 0) {
      return {
        matchedValue: null,
        selectionReason: "No profile loaded or profile is empty",
        source: "none",
      };
    }

    if (classification.canonicalField === "UNKNOWN" || classification.isSensitive) {
      return {
        matchedValue: null,
        selectionReason: classification.isSensitive
          ? "Field flagged as sensitive"
          : "Field is unclassified",
        source: "none",
      };
    }

    const targetCanonical = classification.canonicalField;
    const searchKeys = CANONICAL_FALLBACKS[targetCanonical] ?? [targetCanonical];

    // Search for matching field in user's profile across all fallback keys
    let candidates: ProfileField[] = [];
    for (const key of searchKeys) {
      const matches = profile.fields.filter((f) => f.canonicalField === key);
      if (matches.length > 0) {
        candidates = matches;
        break;
      }
    }

    if (candidates.length === 0) {
      return {
        matchedValue: null,
        selectionReason: `No value found for ${targetCanonical} in profile`,
        source: "none",
      };
    }

    // Prefer preferred field, else first saved candidate
    const preferred = candidates.find((f) => f.isPreferred) ?? candidates[0]!;

    return {
      matchedValue: preferred.value,
      selectionReason: `Matched from profile (${preferred.canonicalField})`,
      source: "profile",
    };
  }
}
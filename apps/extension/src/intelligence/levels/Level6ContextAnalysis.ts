/**
 * Level 6: Context Analysis
 *
 * WHAT: Use nearby text and fieldset legends to add context signals.
 * WHY:  A field labeled just "Name" is ambiguous. But if it is inside
 *       a fieldset labeled "Emergency Contact", it is probably the
 *       emergency contact's name.
 * HOW:  Match section labels and nearby text against alias database
 *       to find related canonical fields, then boost confidence for
 *       fields already suggested by other levels.
 *
 * This level does NOT produce standalone classifications — it only
 * emits soft "context boost" signals that reinforce other levels'
 * suggestions. The combiner uses these to break ties.
 */

import { lookupBuiltinAlias } from '../../detection/taxonomy';
import type { LevelSignal } from '../ClassificationCombiner';

/**
 * How much confidence boost context provides. Small on purpose —
 * context should tip the scale, not dominate.
 */
const CONTEXT_BOOST = 0.15;

/**
 * Match section context to canonical field categories.
 * If a section says "Education", we boost education fields.
 */
const SECTION_CATEGORIES: Readonly<Record<string, string[]>> = {
  education: ['UNIVERSITY', 'DEGREE', 'MAJOR', 'MINOR', 'CGPA', 'GRADUATION_YEAR', 'ENROLLMENT_YEAR', 'STUDENT_ID'],
  employment: ['COMPANY', 'JOB_TITLE', 'DEPARTMENT', 'WORK_EMAIL', 'WORK_PHONE'],
  contact: ['EMAIL', 'PHONE', 'ALTERNATE_PHONE'],
  address: ['STREET_ADDRESS', 'ADDRESS_LINE_2', 'CITY', 'STATE', 'PROVINCE', 'POSTAL_CODE', 'COUNTRY'],
  emergency: ['EMERGENCY_CONTACT_NAME', 'EMERGENCY_CONTACT_PHONE', 'EMERGENCY_CONTACT_RELATIONSHIP'],
  personal: ['DATE_OF_BIRTH', 'GENDER', 'NATIONALITY', 'ETHNICITY', 'LANGUAGE'],
};

/**
 * Keyword to category mapping — used to detect which category
 * a section belongs to.
 */
const CATEGORY_KEYWORDS: Readonly<Record<string, string[]>> = {
  education: ['education', 'academic', 'school', 'university', 'college', 'degree'],
  employment: ['employment', 'work', 'job', 'career', 'professional', 'company'],
  contact: ['contact', 'reach', 'get in touch'],
  address: ['address', 'shipping', 'billing', 'mailing', 'residence', 'home', 'location'],
  emergency: ['emergency', 'urgent', 'crisis'],
  personal: ['personal', 'about you', 'demographics', 'basic info'],
};

export function classifyByContext(descriptor: {
  parentSectionLabel: string | null;
  nearbyText: string[];
}): LevelSignal[] {
  const signals: LevelSignal[] = [];

  // Determine the section's category
  const sectionCategory = detectSectionCategory(descriptor.parentSectionLabel);
  if (sectionCategory) {
    const boostedFields = SECTION_CATEGORIES[sectionCategory] ?? [];
    for (const field of boostedFields) {
      signals.push({
        level: 6,
        canonicalField: field as LevelSignal['canonicalField'],
        confidence: CONTEXT_BOOST,
        reason: {
          type: 'section_match',
          description: `Field is inside "${descriptor.parentSectionLabel}" section`,
          contribution: CONTEXT_BOOST,
        },
      });
    }
  }

  // Check nearby text for direct alias hits
  // These are weaker than actual labels, so we halve the confidence
  for (const text of descriptor.nearbyText) {
    const match = lookupBuiltinAlias(text);
    if (match) {
      signals.push({
        level: 6,
        canonicalField: match.canonicalField,
        confidence: match.confidence * 0.4,
        reason: {
          type: 'context_match',
          description: `Nearby text "${text}" suggests ${match.canonicalField}`,
          contribution: match.confidence * 0.4,
        },
      });
    }
  }

  return signals;
}

function detectSectionCategory(sectionLabel: string | null): string | null {
  if (!sectionLabel) return null;

  const normalized = sectionLabel.toLowerCase();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (normalized.includes(keyword)) {
        return category;
      }
    }
  }

  return null;
}
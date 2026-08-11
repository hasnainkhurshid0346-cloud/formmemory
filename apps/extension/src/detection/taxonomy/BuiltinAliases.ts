/**
 * BuiltinAliases
 *
 * WHAT: A curated database of human-readable label variations
 *       and how they map to canonical field types.
 * WHY:  Labels are what users see. "Academic Institution",
 *       "College / University", "Where did you study?" all mean the
 *       same thing. We need to recognize these variations.
 * HOW:  Text normalization + phrase-level matching.
 *
 * DIFFERENCE FROM KNOWN PATTERNS:
 * - Known Patterns match on name/id attributes (machine-readable)
 * - Built-in Aliases match on label text (human-readable)
 *
 * Both are used together. If either matches, we have a signal.
 */

import type { CanonicalFieldType } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BuiltinAlias {
  /** The label phrase to match (already normalized) */
  phrase: string;
  /** The canonical field this phrase maps to */
  canonicalField: CanonicalFieldType;
  /** Confidence when this alias matches */
  confidence: number;
  /**
   * Match strategy:
   * - 'equals'   : normalized label must equal this exactly
   * - 'contains' : normalized label must contain this as a phrase
   */
  matchType: 'equals' | 'contains';
}

// ─── Aliases ──────────────────────────────────────────────────────────────────

/**
 * Hand-curated aliases for common label patterns.
 * "equals" matches are more specific and get higher confidence.
 * "contains" matches are more flexible but slightly lower confidence.
 */
export const BUILTIN_ALIASES: readonly BuiltinAlias[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // NAMES
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'first name', matchType: 'equals', canonicalField: 'FIRST_NAME', confidence: 0.98 },
  { phrase: 'given name', matchType: 'equals', canonicalField: 'FIRST_NAME', confidence: 0.98 },
  { phrase: 'forename', matchType: 'equals', canonicalField: 'FIRST_NAME', confidence: 0.96 },
  { phrase: 'first', matchType: 'equals', canonicalField: 'FIRST_NAME', confidence: 0.85 },
  { phrase: 'first name', matchType: 'contains', canonicalField: 'FIRST_NAME', confidence: 0.90 },
  { phrase: 'given name', matchType: 'contains', canonicalField: 'FIRST_NAME', confidence: 0.90 },

  { phrase: 'middle name', matchType: 'equals', canonicalField: 'MIDDLE_NAME', confidence: 0.98 },
  { phrase: 'middle initial', matchType: 'equals', canonicalField: 'MIDDLE_NAME', confidence: 0.94 },
  { phrase: 'middle', matchType: 'equals', canonicalField: 'MIDDLE_NAME', confidence: 0.80 },
  { phrase: 'middle name', matchType: 'contains', canonicalField: 'MIDDLE_NAME', confidence: 0.90 },

  { phrase: 'last name', matchType: 'equals', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { phrase: 'family name', matchType: 'equals', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { phrase: 'surname', matchType: 'equals', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { phrase: 'last', matchType: 'equals', canonicalField: 'LAST_NAME', confidence: 0.85 },
  { phrase: 'last name', matchType: 'contains', canonicalField: 'LAST_NAME', confidence: 0.90 },
  { phrase: 'family name', matchType: 'contains', canonicalField: 'LAST_NAME', confidence: 0.90 },

  { phrase: 'full name', matchType: 'equals', canonicalField: 'FULL_NAME', confidence: 0.98 },
  { phrase: 'your name', matchType: 'equals', canonicalField: 'FULL_NAME', confidence: 0.92 },
  { phrase: 'name', matchType: 'equals', canonicalField: 'FULL_NAME', confidence: 0.70 },
  { phrase: 'legal name', matchType: 'equals', canonicalField: 'FULL_NAME', confidence: 0.95 },
  { phrase: 'display name', matchType: 'equals', canonicalField: 'FULL_NAME', confidence: 0.85 },

  { phrase: 'preferred name', matchType: 'equals', canonicalField: 'PREFERRED_NAME', confidence: 0.96 },
  { phrase: 'nickname', matchType: 'equals', canonicalField: 'PREFERRED_NAME', confidence: 0.94 },
  { phrase: 'what should we call you', matchType: 'contains', canonicalField: 'PREFERRED_NAME', confidence: 0.90 },

  { phrase: 'salutation', matchType: 'equals', canonicalField: 'TITLE', confidence: 0.94 },
  { phrase: 'title', matchType: 'equals', canonicalField: 'TITLE', confidence: 0.68 },
  { phrase: 'prefix', matchType: 'equals', canonicalField: 'TITLE', confidence: 0.75 },

  { phrase: 'suffix', matchType: 'equals', canonicalField: 'SUFFIX', confidence: 0.86 },

  // ═══════════════════════════════════════════════════════════════════════════
  // CONTACT
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'email', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.98 },
  { phrase: 'email address', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.99 },
  { phrase: 'e mail', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.96 },
  { phrase: 'e mail address', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.98 },
  { phrase: 'your email', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.95 },
  { phrase: 'contact email', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.94 },
  { phrase: 'personal email', matchType: 'equals', canonicalField: 'EMAIL', confidence: 0.95 },
  { phrase: 'email', matchType: 'contains', canonicalField: 'EMAIL', confidence: 0.85 },

  { phrase: 'phone', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.94 },
  { phrase: 'phone number', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.98 },
  { phrase: 'mobile', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.94 },
  { phrase: 'mobile number', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.96 },
  { phrase: 'mobile phone', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.96 },
  { phrase: 'cell', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.86 },
  { phrase: 'cell number', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.96 },
  { phrase: 'cell phone', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.96 },
  { phrase: 'telephone', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.94 },
  { phrase: 'contact number', matchType: 'equals', canonicalField: 'PHONE', confidence: 0.90 },
  { phrase: 'phone', matchType: 'contains', canonicalField: 'PHONE', confidence: 0.80 },

  { phrase: 'website', matchType: 'equals', canonicalField: 'WEBSITE', confidence: 0.96 },
  { phrase: 'personal website', matchType: 'equals', canonicalField: 'WEBSITE', confidence: 0.98 },
  { phrase: 'homepage', matchType: 'equals', canonicalField: 'WEBSITE', confidence: 0.94 },
  { phrase: 'url', matchType: 'equals', canonicalField: 'WEBSITE', confidence: 0.88 },
  { phrase: 'web address', matchType: 'equals', canonicalField: 'WEBSITE', confidence: 0.92 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ADDRESS
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'address', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.88 },
  { phrase: 'street address', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.98 },
  { phrase: 'street', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.90 },
  { phrase: 'address line 1', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.98 },
  { phrase: 'address line one', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.96 },
  { phrase: 'mailing address', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.94 },
  { phrase: 'home address', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.92 },
  { phrase: 'residential address', matchType: 'equals', canonicalField: 'STREET_ADDRESS', confidence: 0.92 },

  { phrase: 'address line 2', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.98 },
  { phrase: 'address line two', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.96 },
  { phrase: 'apartment', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.92 },
  { phrase: 'apt', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.85 },
  { phrase: 'unit', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.75 },
  { phrase: 'suite', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.86 },
  { phrase: 'apartment number', matchType: 'equals', canonicalField: 'ADDRESS_LINE_2', confidence: 0.94 },

  { phrase: 'city', matchType: 'equals', canonicalField: 'CITY', confidence: 0.98 },
  { phrase: 'town', matchType: 'equals', canonicalField: 'CITY', confidence: 0.90 },
  { phrase: 'city town', matchType: 'contains', canonicalField: 'CITY', confidence: 0.94 },

  { phrase: 'state', matchType: 'equals', canonicalField: 'STATE', confidence: 0.94 },
  { phrase: 'state province', matchType: 'contains', canonicalField: 'STATE', confidence: 0.90 },

  { phrase: 'province', matchType: 'equals', canonicalField: 'PROVINCE', confidence: 0.96 },

  { phrase: 'zip', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.96 },
  { phrase: 'zip code', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { phrase: 'postal code', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { phrase: 'postcode', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { phrase: 'post code', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.96 },
  { phrase: 'pin code', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.96 },
  { phrase: 'pincode', matchType: 'equals', canonicalField: 'POSTAL_CODE', confidence: 0.96 },

  { phrase: 'country', matchType: 'equals', canonicalField: 'COUNTRY', confidence: 0.98 },
  { phrase: 'country of residence', matchType: 'equals', canonicalField: 'COUNTRY', confidence: 0.96 },
  { phrase: 'country region', matchType: 'contains', canonicalField: 'COUNTRY', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // EDUCATION
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'university', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { phrase: 'college', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.94 },
  { phrase: 'college university', matchType: 'contains', canonicalField: 'UNIVERSITY', confidence: 0.96 },
  { phrase: 'school', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.78 },
  { phrase: 'institution', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.86 },
  { phrase: 'academic institution', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { phrase: 'university name', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { phrase: 'college name', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { phrase: 'school name', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.94 },
  { phrase: 'name of university', matchType: 'contains', canonicalField: 'UNIVERSITY', confidence: 0.96 },
  { phrase: 'name of college', matchType: 'contains', canonicalField: 'UNIVERSITY', confidence: 0.96 },
  { phrase: 'name of institution', matchType: 'contains', canonicalField: 'UNIVERSITY', confidence: 0.94 },
  { phrase: 'where did you study', matchType: 'contains', canonicalField: 'UNIVERSITY', confidence: 0.90 },
  { phrase: 'alma mater', matchType: 'equals', canonicalField: 'UNIVERSITY', confidence: 0.94 },

  { phrase: 'degree', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.96 },
  { phrase: 'degree name', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.98 },
  { phrase: 'qualification', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.90 },
  { phrase: 'highest qualification', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.94 },
  { phrase: 'education level', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.90 },
  { phrase: 'level of education', matchType: 'equals', canonicalField: 'DEGREE', confidence: 0.90 },

  { phrase: 'major', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.96 },
  { phrase: 'field of study', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.98 },
  { phrase: 'area of study', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.94 },
  { phrase: 'course of study', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.90 },
  { phrase: 'concentration', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.86 },
  { phrase: 'specialization', matchType: 'equals', canonicalField: 'MAJOR', confidence: 0.88 },

  { phrase: 'minor', matchType: 'equals', canonicalField: 'MINOR', confidence: 0.80 },

  { phrase: 'cgpa', matchType: 'equals', canonicalField: 'CGPA', confidence: 0.98 },
  { phrase: 'gpa', matchType: 'equals', canonicalField: 'CGPA', confidence: 0.98 },
  { phrase: 'grade point average', matchType: 'equals', canonicalField: 'CGPA', confidence: 0.98 },
  { phrase: 'cumulative gpa', matchType: 'equals', canonicalField: 'CGPA', confidence: 0.98 },
  { phrase: 'grades', matchType: 'equals', canonicalField: 'CGPA', confidence: 0.65 },

  { phrase: 'graduation year', matchType: 'equals', canonicalField: 'GRADUATION_YEAR', confidence: 0.98 },
  { phrase: 'year of graduation', matchType: 'equals', canonicalField: 'GRADUATION_YEAR', confidence: 0.98 },
  { phrase: 'expected graduation', matchType: 'contains', canonicalField: 'GRADUATION_YEAR', confidence: 0.94 },

  { phrase: 'enrollment year', matchType: 'equals', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.96 },
  { phrase: 'year of enrollment', matchType: 'equals', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.96 },
  { phrase: 'admission year', matchType: 'equals', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.94 },

  { phrase: 'student id', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.96 },
  { phrase: 'student number', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.96 },
  { phrase: 'roll number', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.94 },
  { phrase: 'roll no', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.92 },
  { phrase: 'enrollment number', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.94 },
  { phrase: 'registration number', matchType: 'equals', canonicalField: 'STUDENT_ID', confidence: 0.88 },

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPLOYMENT
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'company', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.96 },
  { phrase: 'company name', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.98 },
  { phrase: 'employer', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.94 },
  { phrase: 'employer name', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.98 },
  { phrase: 'organization', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.94 },
  { phrase: 'organisation', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.94 },
  { phrase: 'organization name', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.98 },
  { phrase: 'current employer', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.94 },
  { phrase: 'workplace', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.90 },
  { phrase: 'business name', matchType: 'equals', canonicalField: 'COMPANY', confidence: 0.90 },

  { phrase: 'job title', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.98 },
  { phrase: 'position', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.86 },
  { phrase: 'role', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.72 },
  { phrase: 'occupation', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.92 },
  { phrase: 'profession', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.86 },
  { phrase: 'designation', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.92 },
  { phrase: 'current position', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.94 },
  { phrase: 'current job', matchType: 'equals', canonicalField: 'JOB_TITLE', confidence: 0.90 },
  { phrase: 'what do you do', matchType: 'contains', canonicalField: 'JOB_TITLE', confidence: 0.80 },

  { phrase: 'department', matchType: 'equals', canonicalField: 'DEPARTMENT', confidence: 0.94 },
  { phrase: 'division', matchType: 'equals', canonicalField: 'DEPARTMENT', confidence: 0.80 },
  { phrase: 'team', matchType: 'equals', canonicalField: 'DEPARTMENT', confidence: 0.60 },

  { phrase: 'work email', matchType: 'equals', canonicalField: 'WORK_EMAIL', confidence: 0.98 },
  { phrase: 'business email', matchType: 'equals', canonicalField: 'WORK_EMAIL', confidence: 0.96 },
  { phrase: 'office email', matchType: 'equals', canonicalField: 'WORK_EMAIL', confidence: 0.96 },
  { phrase: 'company email', matchType: 'equals', canonicalField: 'WORK_EMAIL', confidence: 0.96 },

  { phrase: 'work phone', matchType: 'equals', canonicalField: 'WORK_PHONE', confidence: 0.98 },
  { phrase: 'office phone', matchType: 'equals', canonicalField: 'WORK_PHONE', confidence: 0.96 },
  { phrase: 'business phone', matchType: 'equals', canonicalField: 'WORK_PHONE', confidence: 0.96 },

  // ═══════════════════════════════════════════════════════════════════════════
  // PERSONAL
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'date of birth', matchType: 'equals', canonicalField: 'DATE_OF_BIRTH', confidence: 0.98 },
  { phrase: 'birth date', matchType: 'equals', canonicalField: 'DATE_OF_BIRTH', confidence: 0.98 },
  { phrase: 'birthday', matchType: 'equals', canonicalField: 'DATE_OF_BIRTH', confidence: 0.94 },
  { phrase: 'birthdate', matchType: 'equals', canonicalField: 'DATE_OF_BIRTH', confidence: 0.96 },
  { phrase: 'dob', matchType: 'equals', canonicalField: 'DATE_OF_BIRTH', confidence: 0.96 },
  { phrase: 'when were you born', matchType: 'contains', canonicalField: 'DATE_OF_BIRTH', confidence: 0.90 },

  { phrase: 'gender', matchType: 'equals', canonicalField: 'GENDER', confidence: 0.96 },
  { phrase: 'sex', matchType: 'equals', canonicalField: 'GENDER', confidence: 0.88 },

  { phrase: 'nationality', matchType: 'equals', canonicalField: 'NATIONALITY', confidence: 0.98 },
  { phrase: 'citizenship', matchType: 'equals', canonicalField: 'NATIONALITY', confidence: 0.94 },
  { phrase: 'country of citizenship', matchType: 'equals', canonicalField: 'NATIONALITY', confidence: 0.96 },
  { phrase: 'nationality country', matchType: 'contains', canonicalField: 'NATIONALITY', confidence: 0.94 },

  { phrase: 'ethnicity', matchType: 'equals', canonicalField: 'ETHNICITY', confidence: 0.96 },
  { phrase: 'race', matchType: 'equals', canonicalField: 'ETHNICITY', confidence: 0.82 },
  { phrase: 'race ethnicity', matchType: 'contains', canonicalField: 'ETHNICITY', confidence: 0.94 },

  { phrase: 'language', matchType: 'equals', canonicalField: 'LANGUAGE', confidence: 0.86 },
  { phrase: 'preferred language', matchType: 'equals', canonicalField: 'LANGUAGE', confidence: 0.96 },
  { phrase: 'native language', matchType: 'equals', canonicalField: 'LANGUAGE', confidence: 0.94 },
  { phrase: 'primary language', matchType: 'equals', canonicalField: 'LANGUAGE', confidence: 0.92 },

  // ═══════════════════════════════════════════════════════════════════════════
  // FAMILY & EMERGENCY
  // ═══════════════════════════════════════════════════════════════════════════

  { phrase: 'parent name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.96 },
  { phrase: 'guardian name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.96 },
  { phrase: 'father name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.92 },
  { phrase: 'father s name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.94 },
  { phrase: 'mother name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.92 },
  { phrase: 'mother s name', matchType: 'equals', canonicalField: 'PARENT_NAME', confidence: 0.94 },
  { phrase: 'parent guardian', matchType: 'contains', canonicalField: 'PARENT_NAME', confidence: 0.90 },

  { phrase: 'emergency contact', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.92 },
  { phrase: 'emergency contact name', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.98 },
  { phrase: 'in case of emergency', matchType: 'contains', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.88 },

  { phrase: 'emergency phone', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.96 },
  { phrase: 'emergency contact phone', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.98 },
  { phrase: 'emergency number', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.94 },
  { phrase: 'emergency contact number', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.98 },

  { phrase: 'emergency relationship', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_RELATIONSHIP', confidence: 0.98 },
  { phrase: 'relationship to emergency contact', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_RELATIONSHIP', confidence: 0.96 },
  { phrase: 'relationship', matchType: 'equals', canonicalField: 'EMERGENCY_CONTACT_RELATIONSHIP', confidence: 0.65 },
];

// ─── Lookup ──────────────────────────────────────────────────────────────────

/**
 * Result of a builtin alias lookup.
 */
export interface BuiltinAliasMatch {
  canonicalField: CanonicalFieldType;
  confidence: number;
  matchedPhrase: string;
  matchType: 'equals' | 'contains';
}

/**
 * Normalize label text for alias matching.
 * - Lowercase
 * - Convert punctuation to spaces
 * - Collapse whitespace
 *
 * Example: "Academic-Institution!" → "academic institution"
 * Example: "  What is your email?  " → "what is your email"
 */
export function normalizeForAliasMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')       // punctuation → space
    .replace(/[_-]/g, ' ')          // underscores/hyphens → space
    .replace(/\s+/g, ' ')           // collapse whitespace
    .trim();
}

/**
 * Match a label against the built-in aliases.
 * Returns the best match, or null if none matched.
 */
export function lookupBuiltinAlias(label: string | null): BuiltinAliasMatch | null {
  if (!label) return null;

  const normalized = normalizeForAliasMatch(label);
  if (!normalized) return null;

  let bestMatch: BuiltinAliasMatch | null = null;

  for (const alias of BUILTIN_ALIASES) {
    let matches = false;

    if (alias.matchType === 'equals') {
      matches = normalized === alias.phrase;
    } else {
      // 'contains': the alias phrase must appear as a substring
      matches = normalized.includes(alias.phrase);
    }

    if (matches) {
      const candidate: BuiltinAliasMatch = {
        canonicalField: alias.canonicalField,
        confidence: alias.confidence,
        matchedPhrase: alias.phrase,
        matchType: alias.matchType,
      };

      if (!bestMatch) {
        bestMatch = candidate;
        continue;
      }

      // Prefer equals over contains
      if (bestMatch.matchType === 'contains' && candidate.matchType === 'equals') {
        bestMatch = candidate;
        continue;
      }
      if (bestMatch.matchType === 'equals' && candidate.matchType === 'contains') {
        continue;
      }

      // Same match type — prefer higher confidence
      if (candidate.confidence > bestMatch.confidence) {
        bestMatch = candidate;
      }
    }
  }

  return bestMatch;
}
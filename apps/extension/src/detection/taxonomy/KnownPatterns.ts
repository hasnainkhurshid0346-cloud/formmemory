/**
 * KnownPatterns
 *
 * WHAT: A curated dictionary of common field names/ids used across websites.
 * WHY:  Websites use predictable patterns. "email", "fname", "zip" appear
 *       on thousands of sites. Matching them directly is faster and more
 *       reliable than fuzzy analysis.
 * HOW:  Normalize the field name (lowercase, strip separators) then look up.
 *
 * TWO KINDS OF PATTERNS:
 * - EXACT: full string must match after normalization
 *   e.g. "email" (exact) matches name="email" but not name="user_email"
 * - SUFFIX: normalized name must end with the pattern
 *   e.g. "email" (suffix) matches name="user_email" and name="contact-email"
 *
 * We use EXACT for short generic terms to avoid false positives.
 * We use SUFFIX for longer specific terms.
 */

import type { CanonicalFieldType } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface KnownPattern {
  /** The pattern to match (already normalized: lowercase, no separators) */
  pattern: string;
  /** How to match: 'exact' or 'suffix' */
  matchType: 'exact' | 'suffix';
  /** The canonical field this pattern maps to */
  canonicalField: CanonicalFieldType;
  /** Confidence adjustment (0.0 to 1.0). Higher = more confident. */
  confidence: number;
}

// ─── Pattern Database ────────────────────────────────────────────────────────

/**
 * Every entry is a hand-curated pattern that appears on many websites.
 * Add new patterns here as we discover them in the wild.
 */
export const KNOWN_PATTERNS: readonly KnownPattern[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // IDENTITY — Names
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'firstname', matchType: 'exact', canonicalField: 'FIRST_NAME', confidence: 0.98 },
  { pattern: 'fname', matchType: 'exact', canonicalField: 'FIRST_NAME', confidence: 0.98 },
  { pattern: 'givenname', matchType: 'exact', canonicalField: 'FIRST_NAME', confidence: 0.98 },
  { pattern: 'forename', matchType: 'exact', canonicalField: 'FIRST_NAME', confidence: 0.95 },
  { pattern: 'firstname', matchType: 'suffix', canonicalField: 'FIRST_NAME', confidence: 0.92 },
  { pattern: 'fname', matchType: 'suffix', canonicalField: 'FIRST_NAME', confidence: 0.90 },

  { pattern: 'middlename', matchType: 'exact', canonicalField: 'MIDDLE_NAME', confidence: 0.98 },
  { pattern: 'mname', matchType: 'exact', canonicalField: 'MIDDLE_NAME', confidence: 0.95 },
  { pattern: 'middleinitial', matchType: 'exact', canonicalField: 'MIDDLE_NAME', confidence: 0.90 },
  { pattern: 'middleinit', matchType: 'exact', canonicalField: 'MIDDLE_NAME', confidence: 0.90 },

  { pattern: 'lastname', matchType: 'exact', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { pattern: 'lname', matchType: 'exact', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { pattern: 'surname', matchType: 'exact', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { pattern: 'familyname', matchType: 'exact', canonicalField: 'LAST_NAME', confidence: 0.98 },
  { pattern: 'lastname', matchType: 'suffix', canonicalField: 'LAST_NAME', confidence: 0.92 },

  { pattern: 'fullname', matchType: 'exact', canonicalField: 'FULL_NAME', confidence: 0.97 },
  { pattern: 'name', matchType: 'exact', canonicalField: 'FULL_NAME', confidence: 0.72 },
  { pattern: 'yourname', matchType: 'exact', canonicalField: 'FULL_NAME', confidence: 0.85 },
  { pattern: 'displayname', matchType: 'exact', canonicalField: 'FULL_NAME', confidence: 0.80 },

  { pattern: 'preferredname', matchType: 'exact', canonicalField: 'PREFERRED_NAME', confidence: 0.95 },
  { pattern: 'nickname', matchType: 'exact', canonicalField: 'PREFERRED_NAME', confidence: 0.95 },
  { pattern: 'preferred', matchType: 'exact', canonicalField: 'PREFERRED_NAME', confidence: 0.75 },

  { pattern: 'title', matchType: 'exact', canonicalField: 'TITLE', confidence: 0.72 },
  { pattern: 'salutation', matchType: 'exact', canonicalField: 'TITLE', confidence: 0.94 },
  { pattern: 'prefix', matchType: 'exact', canonicalField: 'TITLE', confidence: 0.78 },

  { pattern: 'suffix', matchType: 'exact', canonicalField: 'SUFFIX', confidence: 0.86 },

  // ═══════════════════════════════════════════════════════════════════════════
  // CONTACT
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'email', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.99 },
  { pattern: 'emailaddress', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.99 },
  { pattern: 'emailaddr', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.97 },
  { pattern: 'useremail', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.98 },
  { pattern: 'email', matchType: 'suffix', canonicalField: 'EMAIL', confidence: 0.93 },
  { pattern: 'mail', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.82 },
  { pattern: 'emailid', matchType: 'exact', canonicalField: 'EMAIL', confidence: 0.96 },

  { pattern: 'phone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.97 },
  { pattern: 'phonenumber', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.98 },
  { pattern: 'phoneno', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.96 },
  { pattern: 'mobile', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'mobileno', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'mobilenumber', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'telephone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'tel', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.88 },
  { pattern: 'cellphone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'cell', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.82 },
  { pattern: 'contact', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.65 },
  { pattern: 'contactnumber', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.86 },

  { pattern: 'website', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.96 },
  { pattern: 'url', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.90 },
  { pattern: 'homepage', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.92 },
  { pattern: 'personalwebsite', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.96 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ADDRESS
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'address', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.86 },
  { pattern: 'streetaddress', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.98 },
  { pattern: 'street', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.92 },
  { pattern: 'addressline1', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.98 },
  { pattern: 'addr1', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.96 },
  { pattern: 'address1', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.96 },
  { pattern: 'billingaddress', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.90 },
  { pattern: 'shippingaddress', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.90 },

  { pattern: 'addressline2', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.98 },
  { pattern: 'addr2', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.96 },
  { pattern: 'address2', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.96 },
  { pattern: 'apartment', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.90 },
  { pattern: 'apt', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.85 },
  { pattern: 'unit', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.75 },
  { pattern: 'suite', matchType: 'exact', canonicalField: 'ADDRESS_LINE_2', confidence: 0.86 },

  { pattern: 'city', matchType: 'exact', canonicalField: 'CITY', confidence: 0.98 },
  { pattern: 'town', matchType: 'exact', canonicalField: 'CITY', confidence: 0.90 },
  { pattern: 'locality', matchType: 'exact', canonicalField: 'CITY', confidence: 0.90 },

  { pattern: 'state', matchType: 'exact', canonicalField: 'STATE', confidence: 0.94 },
  { pattern: 'region', matchType: 'exact', canonicalField: 'STATE', confidence: 0.80 },

  { pattern: 'province', matchType: 'exact', canonicalField: 'PROVINCE', confidence: 0.96 },

  { pattern: 'postalcode', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { pattern: 'postcode', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { pattern: 'zip', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.96 },
  { pattern: 'zipcode', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.98 },
  { pattern: 'pincode', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.96 },
  { pattern: 'postal', matchType: 'exact', canonicalField: 'POSTAL_CODE', confidence: 0.86 },

  { pattern: 'country', matchType: 'exact', canonicalField: 'COUNTRY', confidence: 0.98 },
  { pattern: 'countryname', matchType: 'exact', canonicalField: 'COUNTRY', confidence: 0.98 },
  { pattern: 'countrycode', matchType: 'exact', canonicalField: 'COUNTRY', confidence: 0.90 },
  { pattern: 'nation', matchType: 'exact', canonicalField: 'COUNTRY', confidence: 0.80 },

  // ═══════════════════════════════════════════════════════════════════════════
  // EDUCATION
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'university', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { pattern: 'college', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.94 },
  { pattern: 'school', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.80 },
  { pattern: 'institution', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.86 },
  { pattern: 'academicinstitution', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.96 },
  { pattern: 'schoolname', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.90 },
  { pattern: 'universityname', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.98 },
  { pattern: 'collegename', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.96 },
  { pattern: 'alma', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.70 },
  { pattern: 'almamater', matchType: 'exact', canonicalField: 'UNIVERSITY', confidence: 0.94 },

  { pattern: 'degree', matchType: 'exact', canonicalField: 'DEGREE', confidence: 0.96 },
  { pattern: 'degreename', matchType: 'exact', canonicalField: 'DEGREE', confidence: 0.98 },
  { pattern: 'qualification', matchType: 'exact', canonicalField: 'DEGREE', confidence: 0.85 },
  { pattern: 'educationlevel', matchType: 'exact', canonicalField: 'DEGREE', confidence: 0.85 },

  { pattern: 'major', matchType: 'exact', canonicalField: 'MAJOR', confidence: 0.96 },
  { pattern: 'fieldofstudy', matchType: 'exact', canonicalField: 'MAJOR', confidence: 0.98 },
  { pattern: 'studyfield', matchType: 'exact', canonicalField: 'MAJOR', confidence: 0.95 },
  { pattern: 'concentration', matchType: 'exact', canonicalField: 'MAJOR', confidence: 0.86 },
  { pattern: 'specialization', matchType: 'exact', canonicalField: 'MAJOR', confidence: 0.88 },

  { pattern: 'minor', matchType: 'exact', canonicalField: 'MINOR', confidence: 0.85 },

  { pattern: 'cgpa', matchType: 'exact', canonicalField: 'CGPA', confidence: 0.98 },
  { pattern: 'gpa', matchType: 'exact', canonicalField: 'CGPA', confidence: 0.98 },
  { pattern: 'grade', matchType: 'exact', canonicalField: 'CGPA', confidence: 0.72 },
  { pattern: 'grades', matchType: 'exact', canonicalField: 'CGPA', confidence: 0.72 },
  { pattern: 'gradepointaverage', matchType: 'exact', canonicalField: 'CGPA', confidence: 0.98 },

  { pattern: 'graduationyear', matchType: 'exact', canonicalField: 'GRADUATION_YEAR', confidence: 0.98 },
  { pattern: 'gradyear', matchType: 'exact', canonicalField: 'GRADUATION_YEAR', confidence: 0.94 },
  { pattern: 'yearofgraduation', matchType: 'exact', canonicalField: 'GRADUATION_YEAR', confidence: 0.98 },

  { pattern: 'enrollmentyear', matchType: 'exact', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.96 },
  { pattern: 'yearofenrollment', matchType: 'exact', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.96 },
  { pattern: 'admissionyear', matchType: 'exact', canonicalField: 'ENROLLMENT_YEAR', confidence: 0.94 },

  { pattern: 'studentid', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.96 },
  { pattern: 'studentno', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.94 },
  { pattern: 'studentnumber', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.96 },
  { pattern: 'rollno', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.92 },
  { pattern: 'rollnumber', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.92 },
  { pattern: 'enrollmentnumber', matchType: 'exact', canonicalField: 'STUDENT_ID', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPLOYMENT
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'company', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.96 },
  { pattern: 'companyname', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.98 },
  { pattern: 'employer', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.94 },
  { pattern: 'organization', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.94 },
  { pattern: 'organisation', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.94 },
  { pattern: 'org', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.75 },
  { pattern: 'workplace', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.90 },
  { pattern: 'employername', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.98 },
  { pattern: 'businessname', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.90 },

  { pattern: 'jobtitle', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.98 },
  { pattern: 'title', matchType: 'suffix', canonicalField: 'JOB_TITLE', confidence: 0.72 },
  { pattern: 'position', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.86 },
  { pattern: 'role', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.72 },
  { pattern: 'occupation', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.90 },
  { pattern: 'profession', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.85 },
  { pattern: 'designation', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.90 },

  { pattern: 'department', matchType: 'exact', canonicalField: 'DEPARTMENT', confidence: 0.94 },
  { pattern: 'dept', matchType: 'exact', canonicalField: 'DEPARTMENT', confidence: 0.88 },
  { pattern: 'division', matchType: 'exact', canonicalField: 'DEPARTMENT', confidence: 0.80 },
  { pattern: 'team', matchType: 'exact', canonicalField: 'DEPARTMENT', confidence: 0.62 },

  { pattern: 'workemail', matchType: 'exact', canonicalField: 'WORK_EMAIL', confidence: 0.98 },
  { pattern: 'businessemail', matchType: 'exact', canonicalField: 'WORK_EMAIL', confidence: 0.96 },
  { pattern: 'officeemail', matchType: 'exact', canonicalField: 'WORK_EMAIL', confidence: 0.96 },

  { pattern: 'workphone', matchType: 'exact', canonicalField: 'WORK_PHONE', confidence: 0.98 },
  { pattern: 'officephone', matchType: 'exact', canonicalField: 'WORK_PHONE', confidence: 0.96 },
  { pattern: 'businessphone', matchType: 'exact', canonicalField: 'WORK_PHONE', confidence: 0.96 },

  // ═══════════════════════════════════════════════════════════════════════════
  // PERSONAL
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'dob', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.98 },
  { pattern: 'dateofbirth', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.98 },
  { pattern: 'birthdate', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.98 },
  { pattern: 'birthday', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.94 },
  { pattern: 'bday', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.94 },
  { pattern: 'birth', matchType: 'exact', canonicalField: 'DATE_OF_BIRTH', confidence: 0.80 },

  { pattern: 'gender', matchType: 'exact', canonicalField: 'GENDER', confidence: 0.96 },
  { pattern: 'sex', matchType: 'exact', canonicalField: 'GENDER', confidence: 0.90 },

  { pattern: 'nationality', matchType: 'exact', canonicalField: 'NATIONALITY', confidence: 0.98 },
  { pattern: 'citizenship', matchType: 'exact', canonicalField: 'NATIONALITY', confidence: 0.94 },

  { pattern: 'ethnicity', matchType: 'exact', canonicalField: 'ETHNICITY', confidence: 0.96 },
  { pattern: 'race', matchType: 'exact', canonicalField: 'ETHNICITY', confidence: 0.85 },

  { pattern: 'language', matchType: 'exact', canonicalField: 'LANGUAGE', confidence: 0.90 },
  { pattern: 'preferredlanguage', matchType: 'exact', canonicalField: 'LANGUAGE', confidence: 0.96 },
  { pattern: 'nativelanguage', matchType: 'exact', canonicalField: 'LANGUAGE', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // FAMILY & EMERGENCY
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'parentname', matchType: 'exact', canonicalField: 'PARENT_NAME', confidence: 0.96 },
  { pattern: 'guardianname', matchType: 'exact', canonicalField: 'PARENT_NAME', confidence: 0.96 },
  { pattern: 'fathername', matchType: 'exact', canonicalField: 'PARENT_NAME', confidence: 0.94 },
  { pattern: 'mothername', matchType: 'exact', canonicalField: 'PARENT_NAME', confidence: 0.94 },

  { pattern: 'emergencycontact', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.92 },
  { pattern: 'emergencyname', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.94 },
  { pattern: 'emergencycontactname', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_NAME', confidence: 0.98 },

  { pattern: 'emergencyphone', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.96 },
  { pattern: 'emergencycontactphone', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.98 },
  { pattern: 'emergencynumber', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_PHONE', confidence: 0.94 },

  { pattern: 'emergencyrelationship', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_RELATIONSHIP', confidence: 0.98 },
  { pattern: 'relationshiptocontact', matchType: 'exact', canonicalField: 'EMERGENCY_CONTACT_RELATIONSHIP', confidence: 0.96 },
];

// ─── Pattern Lookup ──────────────────────────────────────────────────────────

/**
 * Result of a known-pattern lookup.
 */
export interface KnownPatternMatch {
  canonicalField: CanonicalFieldType;
  confidence: number;
  matchedPattern: string;
  matchType: 'exact' | 'suffix';
}

/**
 * Normalize a raw name/id for pattern matching.
 * - Lowercase
 * - Remove all separators (spaces, underscores, hyphens)
 * - Remove all non-alphanumeric characters
 *
 * Example: "user-first_name-1" → "userfirstname1"
 * Example: "First Name" → "firstname"
 */
export function normalizeForPatternMatch(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Try to match a raw field name/id against the known patterns.
 * Returns the best match, or null if no pattern matches.
 *
 * "Best" means:
 * 1. Exact matches beat suffix matches
 * 2. Higher confidence beats lower confidence
 */
export function lookupKnownPattern(rawName: string | null): KnownPatternMatch | null {
  if (!rawName) return null;

  const normalized = normalizeForPatternMatch(rawName);
  if (!normalized) return null;

  let bestMatch: KnownPatternMatch | null = null;

  for (const entry of KNOWN_PATTERNS) {
    let matches = false;

    if (entry.matchType === 'exact') {
      matches = normalized === entry.pattern;
    } else {
      // suffix: end of normalized string equals the pattern,
      // AND the pattern is preceded by nothing or a boundary in original.
      // Simplified: just check endsWith on normalized.
      matches = normalized.endsWith(entry.pattern) && normalized.length > entry.pattern.length;
    }

    if (matches) {
      const candidate: KnownPatternMatch = {
        canonicalField: entry.canonicalField,
        confidence: entry.confidence,
        matchedPattern: entry.pattern,
        matchType: entry.matchType,
      };

      if (!bestMatch) {
        bestMatch = candidate;
        continue;
      }

      // Prefer exact over suffix
      if (bestMatch.matchType === 'suffix' && candidate.matchType === 'exact') {
        bestMatch = candidate;
        continue;
      }
      if (bestMatch.matchType === 'exact' && candidate.matchType === 'suffix') {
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
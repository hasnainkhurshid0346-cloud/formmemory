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
  { pattern: 'mobilephone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.96 },
  { pattern: 'telephone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'tel', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.88 },
  { pattern: 'cellphone', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.94 },
  { pattern: 'cell', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.82 },
  { pattern: 'contact', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.65 },
  { pattern: 'contactnumber', matchType: 'exact', canonicalField: 'PHONE', confidence: 0.86 },

  { pattern: 'website', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.96 },
  { pattern: 'url', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.90 },
  { pattern: 'homepage', matchType: 'exact', canonicalField: 'WEBSITE', confidence: 0.92 },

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
  { pattern: 'mailingaddress', matchType: 'exact', canonicalField: 'STREET_ADDRESS', confidence: 0.90 },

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
  { pattern: 'stateprovince', matchType: 'exact', canonicalField: 'STATE', confidence: 0.94 },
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
  // GENERIC EMPLOYMENT (fallback — job-specific patterns below take priority)
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'company', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.92 },
  { pattern: 'companyname', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.94 },
  { pattern: 'employer', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.90 },
  { pattern: 'organization', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.90 },
  { pattern: 'organisation', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.90 },
  { pattern: 'org', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.72 },
  { pattern: 'workplace', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.86 },
  { pattern: 'businessname', matchType: 'exact', canonicalField: 'COMPANY', confidence: 0.88 },

  { pattern: 'jobtitle', matchType: 'exact', canonicalField: 'JOB_TITLE', confidence: 0.94 },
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

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Online Presence
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'linkedin', matchType: 'exact', canonicalField: 'LINKEDIN_URL', confidence: 0.98 },
  { pattern: 'linkedinurl', matchType: 'exact', canonicalField: 'LINKEDIN_URL', confidence: 0.99 },
  { pattern: 'linkedinprofile', matchType: 'exact', canonicalField: 'LINKEDIN_URL', confidence: 0.98 },
  { pattern: 'linkedinlink', matchType: 'exact', canonicalField: 'LINKEDIN_URL', confidence: 0.96 },

  { pattern: 'github', matchType: 'exact', canonicalField: 'GITHUB_URL', confidence: 0.98 },
  { pattern: 'githuburl', matchType: 'exact', canonicalField: 'GITHUB_URL', confidence: 0.99 },
  { pattern: 'githubprofile', matchType: 'exact', canonicalField: 'GITHUB_URL', confidence: 0.98 },
  { pattern: 'githublink', matchType: 'exact', canonicalField: 'GITHUB_URL', confidence: 0.96 },

  { pattern: 'portfolio', matchType: 'exact', canonicalField: 'PORTFOLIO_URL', confidence: 0.96 },
  { pattern: 'portfoliourl', matchType: 'exact', canonicalField: 'PORTFOLIO_URL', confidence: 0.99 },
  { pattern: 'portfoliolink', matchType: 'exact', canonicalField: 'PORTFOLIO_URL', confidence: 0.97 },
  { pattern: 'portfoliowebsite', matchType: 'exact', canonicalField: 'PORTFOLIO_URL', confidence: 0.97 },

  { pattern: 'personalwebsite', matchType: 'exact', canonicalField: 'PERSONAL_WEBSITE', confidence: 0.96 },
  { pattern: 'personalsite', matchType: 'exact', canonicalField: 'PERSONAL_WEBSITE', confidence: 0.94 },
  { pattern: 'blog', matchType: 'exact', canonicalField: 'PERSONAL_WEBSITE', confidence: 0.75 },

  { pattern: 'twitter', matchType: 'exact', canonicalField: 'TWITTER_URL', confidence: 0.94 },
  { pattern: 'twitterhandle', matchType: 'exact', canonicalField: 'TWITTER_URL', confidence: 0.96 },
  { pattern: 'twitterurl', matchType: 'exact', canonicalField: 'TWITTER_URL', confidence: 0.96 },
  { pattern: 'xhandle', matchType: 'exact', canonicalField: 'TWITTER_URL', confidence: 0.90 },

  { pattern: 'behance', matchType: 'exact', canonicalField: 'BEHANCE_URL', confidence: 0.98 },
  { pattern: 'dribbble', matchType: 'exact', canonicalField: 'DRIBBBLE_URL', confidence: 0.98 },
  { pattern: 'stackoverflow', matchType: 'exact', canonicalField: 'STACKOVERFLOW_URL', confidence: 0.98 },
  { pattern: 'medium', matchType: 'exact', canonicalField: 'MEDIUM_URL', confidence: 0.85 },
  { pattern: 'mediumurl', matchType: 'exact', canonicalField: 'MEDIUM_URL', confidence: 0.96 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Current Employment
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'currentcompany', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.98 },
  { pattern: 'currentemployer', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.98 },
  { pattern: 'presentcompany', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.96 },
  { pattern: 'mostrecentcompany', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.96 },
  { pattern: 'mostrecentemployer', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.96 },
  { pattern: 'lastcompany', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.90 },
  { pattern: 'lastemployer', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.92 },

  { pattern: 'currentjobtitle', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.98 },
  { pattern: 'currentposition', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.96 },
  { pattern: 'currentrole', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.94 },
  { pattern: 'presenttitle', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.94 },
  { pattern: 'lasttitle', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.86 },
  { pattern: 'mostrecenttitle', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.96 },

  { pattern: 'jobstartdate', matchType: 'exact', canonicalField: 'CURRENT_JOB_START_DATE', confidence: 0.94 },
  { pattern: 'employmentstart', matchType: 'exact', canonicalField: 'CURRENT_JOB_START_DATE', confidence: 0.92 },
  { pattern: 'jobenddate', matchType: 'exact', canonicalField: 'CURRENT_JOB_END_DATE', confidence: 0.94 },
  { pattern: 'employmentend', matchType: 'exact', canonicalField: 'CURRENT_JOB_END_DATE', confidence: 0.92 },
  { pattern: 'currentlyemployed', matchType: 'exact', canonicalField: 'CURRENTLY_EMPLOYED', confidence: 0.96 },
  { pattern: 'currentlywork', matchType: 'exact', canonicalField: 'CURRENTLY_EMPLOYED', confidence: 0.88 },
  { pattern: 'iscurrentjob', matchType: 'exact', canonicalField: 'CURRENTLY_EMPLOYED', confidence: 0.94 },

  { pattern: 'reasonforleaving', matchType: 'exact', canonicalField: 'REASON_FOR_LEAVING', confidence: 0.98 },
  { pattern: 'whyleaving', matchType: 'exact', canonicalField: 'REASON_FOR_LEAVING', confidence: 0.90 },
  { pattern: 'reasonleaving', matchType: 'exact', canonicalField: 'REASON_FOR_LEAVING', confidence: 0.96 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Compensation
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'salary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.85 },
  { pattern: 'expectedsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.98 },
  { pattern: 'salaryexpectation', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.98 },
  { pattern: 'salaryexpectations', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.98 },
  { pattern: 'desiredsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.96 },
  { pattern: 'salaryrequirement', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.94 },
  { pattern: 'salaryrequirements', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.94 },
  { pattern: 'targetsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.94 },
  { pattern: 'compensation', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.82 },
  { pattern: 'expectedcompensation', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION', confidence: 0.94 },

  { pattern: 'salarymin', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MIN', confidence: 0.94 },
  { pattern: 'minsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MIN', confidence: 0.94 },
  { pattern: 'minimumsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MIN', confidence: 0.94 },
  { pattern: 'salarymax', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MAX', confidence: 0.94 },
  { pattern: 'maxsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MAX', confidence: 0.94 },
  { pattern: 'maximumsalary', matchType: 'exact', canonicalField: 'SALARY_EXPECTATION_MAX', confidence: 0.94 },

  { pattern: 'currentsalary', matchType: 'exact', canonicalField: 'CURRENT_SALARY', confidence: 0.98 },
  { pattern: 'presentsalary', matchType: 'exact', canonicalField: 'CURRENT_SALARY', confidence: 0.94 },
  { pattern: 'currentcompensation', matchType: 'exact', canonicalField: 'CURRENT_SALARY', confidence: 0.94 },

  { pattern: 'hourlyrate', matchType: 'exact', canonicalField: 'DESIRED_HOURLY_RATE', confidence: 0.96 },
  { pattern: 'desiredhourlyrate', matchType: 'exact', canonicalField: 'DESIRED_HOURLY_RATE', confidence: 0.98 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Availability
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'startdate', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.90 },
  { pattern: 'availablestartdate', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.98 },
  { pattern: 'earliestavailable', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.96 },
  { pattern: 'earlieststartdate', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.96 },
  { pattern: 'availability', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.80 },
  { pattern: 'whenavailable', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.88 },
  { pattern: 'availabletostart', matchType: 'exact', canonicalField: 'AVAILABLE_START_DATE', confidence: 0.94 },

  { pattern: 'noticeperiod', matchType: 'exact', canonicalField: 'NOTICE_PERIOD', confidence: 0.98 },
  { pattern: 'noticeneeded', matchType: 'exact', canonicalField: 'NOTICE_PERIOD', confidence: 0.90 },

  { pattern: 'willingtorelocate', matchType: 'exact', canonicalField: 'WILLING_TO_RELOCATE', confidence: 0.98 },
  { pattern: 'openrelocation', matchType: 'exact', canonicalField: 'WILLING_TO_RELOCATE', confidence: 0.94 },
  { pattern: 'relocationok', matchType: 'exact', canonicalField: 'WILLING_TO_RELOCATE', confidence: 0.90 },
  { pattern: 'relocate', matchType: 'exact', canonicalField: 'WILLING_TO_RELOCATE', confidence: 0.82 },

  { pattern: 'preferredlocation', matchType: 'exact', canonicalField: 'PREFERRED_WORK_LOCATION', confidence: 0.96 },
  { pattern: 'preferredworklocation', matchType: 'exact', canonicalField: 'PREFERRED_WORK_LOCATION', confidence: 0.98 },
  { pattern: 'desiredlocation', matchType: 'exact', canonicalField: 'PREFERRED_WORK_LOCATION', confidence: 0.94 },

  { pattern: 'remotepreference', matchType: 'exact', canonicalField: 'REMOTE_PREFERENCE', confidence: 0.96 },
  { pattern: 'workarrangement', matchType: 'exact', canonicalField: 'REMOTE_PREFERENCE', confidence: 0.86 },
  { pattern: 'workstyle', matchType: 'exact', canonicalField: 'REMOTE_PREFERENCE', confidence: 0.80 },
  { pattern: 'remote', matchType: 'exact', canonicalField: 'REMOTE_PREFERENCE', confidence: 0.72 },

  { pattern: 'willingtotravel', matchType: 'exact', canonicalField: 'WILLING_TO_TRAVEL_PERCENTAGE', confidence: 0.96 },
  { pattern: 'travelpercentage', matchType: 'exact', canonicalField: 'WILLING_TO_TRAVEL_PERCENTAGE', confidence: 0.94 },
  { pattern: 'travelrequirement', matchType: 'exact', canonicalField: 'WILLING_TO_TRAVEL_PERCENTAGE', confidence: 0.88 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Experience
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'yearsofexperience', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.98 },
  { pattern: 'yearsexperience', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.96 },
  { pattern: 'totalexperience', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.94 },
  { pattern: 'experienceyears', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.94 },
  { pattern: 'yoe', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.90 },
  { pattern: 'workexperience', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.78 },
  { pattern: 'experience', matchType: 'exact', canonicalField: 'YEARS_EXPERIENCE', confidence: 0.62 },

  { pattern: 'yearsmanagement', matchType: 'exact', canonicalField: 'YEARS_MANAGEMENT_EXPERIENCE', confidence: 0.94 },
  { pattern: 'managementexperience', matchType: 'exact', canonicalField: 'YEARS_MANAGEMENT_EXPERIENCE', confidence: 0.92 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Files
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'resume', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.98 },
  { pattern: 'cv', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.94 },
  { pattern: 'resumefile', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.98 },
  { pattern: 'resumeupload', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.98 },
  { pattern: 'uploadresume', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.98 },
  { pattern: 'cvfile', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.96 },
  { pattern: 'uploadcv', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.96 },
  { pattern: 'attachresume', matchType: 'exact', canonicalField: 'RESUME_FILE', confidence: 0.96 },

  { pattern: 'coverletterfile', matchType: 'exact', canonicalField: 'COVER_LETTER_FILE', confidence: 0.98 },
  { pattern: 'coverletterupload', matchType: 'exact', canonicalField: 'COVER_LETTER_FILE', confidence: 0.96 },

  { pattern: 'portfoliofile', matchType: 'exact', canonicalField: 'PORTFOLIO_FILE', confidence: 0.98 },
  { pattern: 'transcript', matchType: 'exact', canonicalField: 'TRANSCRIPT_FILE', confidence: 0.94 },
  { pattern: 'transcriptfile', matchType: 'exact', canonicalField: 'TRANSCRIPT_FILE', confidence: 0.96 },
  { pattern: 'writingsample', matchType: 'exact', canonicalField: 'WRITING_SAMPLE_FILE', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Cover Letter Text
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'coverletter', matchType: 'exact', canonicalField: 'COVER_LETTER_TEXT', confidence: 0.98 },
  { pattern: 'coverlettertext', matchType: 'exact', canonicalField: 'COVER_LETTER_TEXT', confidence: 0.96 },
  { pattern: 'whyinterestedinrole', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_ROLE', confidence: 0.96 },
  { pattern: 'whythisrole', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_ROLE', confidence: 0.92 },
  { pattern: 'whyapply', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_ROLE', confidence: 0.85 },
  { pattern: 'whyinterestedincompany', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_COMPANY', confidence: 0.96 },
  { pattern: 'whyworkhere', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_COMPANY', confidence: 0.92 },
  { pattern: 'whycompany', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_COMPANY', confidence: 0.85 },
  { pattern: 'motivation', matchType: 'exact', canonicalField: 'WHY_INTERESTED_IN_ROLE', confidence: 0.72 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — References
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'reference1name', matchType: 'exact', canonicalField: 'REFERENCE_1_NAME', confidence: 0.98 },
  { pattern: 'referencename1', matchType: 'exact', canonicalField: 'REFERENCE_1_NAME', confidence: 0.98 },
  { pattern: 'reference1', matchType: 'exact', canonicalField: 'REFERENCE_1_NAME', confidence: 0.85 },
  { pattern: 'referencename', matchType: 'exact', canonicalField: 'REFERENCE_1_NAME', confidence: 0.94 },
  { pattern: 'reference1email', matchType: 'exact', canonicalField: 'REFERENCE_1_EMAIL', confidence: 0.98 },
  { pattern: 'reference1phone', matchType: 'exact', canonicalField: 'REFERENCE_1_PHONE', confidence: 0.98 },
  { pattern: 'reference1company', matchType: 'exact', canonicalField: 'REFERENCE_1_COMPANY', confidence: 0.98 },
  { pattern: 'reference1title', matchType: 'exact', canonicalField: 'REFERENCE_1_TITLE', confidence: 0.98 },
  { pattern: 'reference1relationship', matchType: 'exact', canonicalField: 'REFERENCE_1_RELATIONSHIP', confidence: 0.98 },

  { pattern: 'reference2name', matchType: 'exact', canonicalField: 'REFERENCE_2_NAME', confidence: 0.98 },
  { pattern: 'reference2email', matchType: 'exact', canonicalField: 'REFERENCE_2_EMAIL', confidence: 0.98 },
  { pattern: 'reference2phone', matchType: 'exact', canonicalField: 'REFERENCE_2_PHONE', confidence: 0.98 },

  { pattern: 'reference3name', matchType: 'exact', canonicalField: 'REFERENCE_3_NAME', confidence: 0.98 },
  { pattern: 'reference3email', matchType: 'exact', canonicalField: 'REFERENCE_3_EMAIL', confidence: 0.98 },
  { pattern: 'reference3phone', matchType: 'exact', canonicalField: 'REFERENCE_3_PHONE', confidence: 0.98 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Work Authorization (HIGH STAKES)
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'workauthorization', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.98 },
  { pattern: 'workauth', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.94 },
  { pattern: 'authorizedtowork', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.96 },
  { pattern: 'authorizedforwork', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.94 },
  { pattern: 'legalworkauth', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.94 },
  { pattern: 'eligibletowork', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.92 },
  { pattern: 'workeligibility', matchType: 'exact', canonicalField: 'WORK_AUTHORIZATION', confidence: 0.94 },

  { pattern: 'visasponsorship', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.98 },
  { pattern: 'requiresvisa', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.96 },
  { pattern: 'requiresponsorship', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.96 },
  { pattern: 'needsponsorship', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.94 },
  { pattern: 'sponsorshiprequired', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.98 },
  { pattern: 'visasponsorshiprequired', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.99 },
  { pattern: 'sponsorshipneeded', matchType: 'exact', canonicalField: 'VISA_SPONSORSHIP_REQUIRED', confidence: 0.94 },

  { pattern: 'visastatus', matchType: 'exact', canonicalField: 'VISA_STATUS', confidence: 0.98 },
  { pattern: 'immigrationstatus', matchType: 'exact', canonicalField: 'VISA_STATUS', confidence: 0.94 },
  { pattern: 'visatype', matchType: 'exact', canonicalField: 'VISA_STATUS', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — EEO / Demographics
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'genderidentity', matchType: 'exact', canonicalField: 'GENDER_IDENTITY', confidence: 0.98 },
  { pattern: 'raceethnicity', matchType: 'exact', canonicalField: 'RACE_ETHNICITY', confidence: 0.98 },
  { pattern: 'ethnicorigin', matchType: 'exact', canonicalField: 'RACE_ETHNICITY', confidence: 0.94 },
  { pattern: 'hispaniclatino', matchType: 'exact', canonicalField: 'HISPANIC_LATINO', confidence: 0.98 },
  { pattern: 'hispanicorlatino', matchType: 'exact', canonicalField: 'HISPANIC_LATINO', confidence: 0.98 },

  { pattern: 'veteran', matchType: 'exact', canonicalField: 'VETERAN_STATUS', confidence: 0.94 },
  { pattern: 'veteranstatus', matchType: 'exact', canonicalField: 'VETERAN_STATUS', confidence: 0.98 },
  { pattern: 'protectedveteran', matchType: 'exact', canonicalField: 'VETERAN_STATUS', confidence: 0.98 },
  { pattern: 'militaryservice', matchType: 'exact', canonicalField: 'VETERAN_STATUS', confidence: 0.90 },

  { pattern: 'disability', matchType: 'exact', canonicalField: 'DISABILITY_STATUS', confidence: 0.94 },
  { pattern: 'disabilitystatus', matchType: 'exact', canonicalField: 'DISABILITY_STATUS', confidence: 0.98 },
  { pattern: 'havedisability', matchType: 'exact', canonicalField: 'DISABILITY_STATUS', confidence: 0.94 },

  { pattern: 'lgbtq', matchType: 'exact', canonicalField: 'LGBTQ_STATUS', confidence: 0.94 },
  { pattern: 'lgbtqstatus', matchType: 'exact', canonicalField: 'LGBTQ_STATUS', confidence: 0.96 },

  { pattern: 'pronouns', matchType: 'exact', canonicalField: 'PRONOUNS', confidence: 0.98 },
  { pattern: 'yourpronouns', matchType: 'exact', canonicalField: 'PRONOUNS', confidence: 0.96 },
  { pattern: 'preferredpronouns', matchType: 'exact', canonicalField: 'PRONOUNS', confidence: 0.98 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Legal Questions
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'age18', matchType: 'exact', canonicalField: 'AGE_18_OR_OLDER', confidence: 0.94 },
  { pattern: 'atleast18', matchType: 'exact', canonicalField: 'AGE_18_OR_OLDER', confidence: 0.94 },
  { pattern: 'ageover18', matchType: 'exact', canonicalField: 'AGE_18_OR_OLDER', confidence: 0.94 },

  { pattern: 'criminalhistory', matchType: 'exact', canonicalField: 'CRIMINAL_HISTORY', confidence: 0.96 },
  { pattern: 'criminalrecord', matchType: 'exact', canonicalField: 'CRIMINAL_HISTORY', confidence: 0.96 },
  { pattern: 'convictedfelony', matchType: 'exact', canonicalField: 'CRIMINAL_HISTORY', confidence: 0.94 },
  { pattern: 'felonyconviction', matchType: 'exact', canonicalField: 'CRIMINAL_HISTORY', confidence: 0.94 },

  { pattern: 'previouslyemployed', matchType: 'exact', canonicalField: 'PREVIOUSLY_EMPLOYED_HERE', confidence: 0.94 },
  { pattern: 'workedherebefore', matchType: 'exact', canonicalField: 'PREVIOUSLY_EMPLOYED_HERE', confidence: 0.96 },
  { pattern: 'formeremployee', matchType: 'exact', canonicalField: 'PREVIOUSLY_EMPLOYED_HERE', confidence: 0.92 },

  { pattern: 'relatedtoemployee', matchType: 'exact', canonicalField: 'RELATED_TO_EMPLOYEE', confidence: 0.94 },
  { pattern: 'familyatcompany', matchType: 'exact', canonicalField: 'RELATED_TO_EMPLOYEE', confidence: 0.88 },
  { pattern: 'noncompete', matchType: 'exact', canonicalField: 'NON_COMPETE_AGREEMENT', confidence: 0.96 },
  { pattern: 'noncompeteagreement', matchType: 'exact', canonicalField: 'NON_COMPETE_AGREEMENT', confidence: 0.98 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Referral
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'howdidyouhear', matchType: 'exact', canonicalField: 'HOW_DID_YOU_HEAR', confidence: 0.94 },
  { pattern: 'howdidyoulearn', matchType: 'exact', canonicalField: 'HOW_DID_YOU_HEAR', confidence: 0.94 },
  { pattern: 'referralsource', matchType: 'exact', canonicalField: 'REFERRAL_SOURCE', confidence: 0.98 },
  { pattern: 'source', matchType: 'exact', canonicalField: 'REFERRAL_SOURCE', confidence: 0.72 },
  { pattern: 'referredby', matchType: 'exact', canonicalField: 'REFERRED_BY_EMPLOYEE_NAME', confidence: 0.94 },
  { pattern: 'referrername', matchType: 'exact', canonicalField: 'REFERRED_BY_EMPLOYEE_NAME', confidence: 0.96 },
  { pattern: 'referredbyname', matchType: 'exact', canonicalField: 'REFERRED_BY_EMPLOYEE_NAME', confidence: 0.98 },
  { pattern: 'employeereferral', matchType: 'exact', canonicalField: 'REFERRED_BY_EMPLOYEE_NAME', confidence: 0.94 },

  // ═══════════════════════════════════════════════════════════════════════════
  // ★ JOB APPLICATION — Additional
  // ═══════════════════════════════════════════════════════════════════════════

  { pattern: 'desiredrole', matchType: 'exact', canonicalField: 'DESIRED_ROLE', confidence: 0.94 },
  { pattern: 'desiredposition', matchType: 'exact', canonicalField: 'DESIRED_ROLE', confidence: 0.94 },
  { pattern: 'positionappliedfor', matchType: 'exact', canonicalField: 'DESIRED_ROLE', confidence: 0.90 },

  { pattern: 'clearance', matchType: 'exact', canonicalField: 'GOVERNMENT_CLEARANCE_LEVEL', confidence: 0.88 },
  { pattern: 'securityclearance', matchType: 'exact', canonicalField: 'GOVERNMENT_CLEARANCE_LEVEL', confidence: 0.96 },
  { pattern: 'clearancelevel', matchType: 'exact', canonicalField: 'GOVERNMENT_CLEARANCE_LEVEL', confidence: 0.94 },

  { pattern: 'driverslicense', matchType: 'exact', canonicalField: 'DRIVERS_LICENSE', confidence: 0.94 },
  { pattern: 'driverlicense', matchType: 'exact', canonicalField: 'DRIVERS_LICENSE', confidence: 0.94 },
  { pattern: 'dlnumber', matchType: 'exact', canonicalField: 'DRIVERS_LICENSE', confidence: 0.88 },
  { pattern: 'driverslicensestate', matchType: 'exact', canonicalField: 'DRIVERS_LICENSE_STATE', confidence: 0.96 },


    // Workday / Indexed Experience & Education Suffixes
  { pattern: 'jobtitle', matchType: 'suffix', canonicalField: 'JOB_TITLE', confidence: 0.94 },
  { pattern: 'company', matchType: 'suffix', canonicalField: 'COMPANY', confidence: 0.92 },
  { pattern: 'employer', matchType: 'suffix', canonicalField: 'COMPANY', confidence: 0.90 },
  { pattern: 'school', matchType: 'suffix', canonicalField: 'UNIVERSITY', confidence: 0.90 },
  { pattern: 'university', matchType: 'suffix', canonicalField: 'UNIVERSITY', confidence: 0.94 },
  { pattern: 'degree', matchType: 'suffix', canonicalField: 'DEGREE', confidence: 0.94 },
  { pattern: 'fieldofstudy', matchType: 'suffix', canonicalField: 'MAJOR', confidence: 0.96 },
  { pattern: 'gpa', matchType: 'suffix', canonicalField: 'CGPA', confidence: 0.96 },
  { pattern: 'gradyear', matchType: 'suffix', canonicalField: 'GRADUATION_YEAR', confidence: 0.94 },
  { pattern: 'graduationyear', matchType: 'suffix', canonicalField: 'GRADUATION_YEAR', confidence: 0.96 },



    // ═══════════════════════════════════════════════════════════════════════════
  // WORKDAY EXPERIENCE & DYNAMIC FIELDS
  // ═══════════════════════════════════════════════════════════════════════════
  { pattern: 'workexperiencejobtitle', matchType: 'exact', canonicalField: 'CURRENT_JOB_TITLE', confidence: 0.99 },
  { pattern: 'workexperiencecompany', matchType: 'exact', canonicalField: 'CURRENT_COMPANY', confidence: 0.99 },
  { pattern: 'workexperiencelocation', matchType: 'exact', canonicalField: 'CURRENT_JOB_LOCATION', confidence: 0.96 },
  { pattern: 'workexperiencefromdate', matchType: 'exact', canonicalField: 'CURRENT_JOB_START_DATE', confidence: 0.96 },
  { pattern: 'workexperiencetodate', matchType: 'exact', canonicalField: 'CURRENT_JOB_END_DATE', confidence: 0.96 },
  { pattern: 'workexperiencedescription', matchType: 'exact', canonicalField: 'CURRENT_JOB_DESCRIPTION', confidence: 0.96 },
  { pattern: 'workexperiencecurrentjob', matchType: 'exact', canonicalField: 'CURRENTLY_EMPLOYED', confidence: 0.96 },
];

// ─── Pattern Lookup ──────────────────────────────────────────────────────────

/**
 * Result of a known-pattern lookup.
 */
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
 * - Strip Workday & array prefixes/indices:
 *     "workExperience_0_jobTitle" -> "workexperiencejobtitle"
 *     "education_0_school"        -> "educationschool"
 *     "legalName--firstName"      -> "legalnamefirstname"
 * - Lowercase & remove non-alphanumeric characters
 */
export function normalizeForPatternMatch(raw: string): string {
  if (!raw) return '';

  const cleaned = raw
    .replace(/--/g, '')              // Workday: legalName--firstName -> legalNamefirstName
    .replace(/_[0-9]+_/g, '')        // Workday: workExperience_0_jobTitle -> workExperiencejobTitle
    .replace(/\[[0-9]+\]/g, '');     // Array: workExperience[0]jobTitle -> workExperiencejobTitle

  return cleaned.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Try to match a raw field name/id against the known patterns.
 * Returns the best match, or null if no pattern matches.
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
      // suffix matching: matches if normalized string ends with pattern
      matches = normalized.endsWith(entry.pattern) && normalized.length >= entry.pattern.length;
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
/**
 * Common utility types used throughout FormMemory.
 *
 * These are small building blocks that appear in many other types.
 */

/**
 * A branded type for UUIDs. This prevents accidentally passing
 * a plain string where a UUID is required.
 *
 * Example:
 *   const id: UUID = 'abc' as UUID;     // deliberate cast
 *   const id: UUID = someRandomString;   // TypeScript error
 */
export type UUID = string & { readonly __brand: 'UUID' };

/**
 * A timestamp represented as a Unix millisecond timestamp.
 * We use numbers (not Date objects) because they serialize
 * cleanly to JSON and store well in IndexedDB.
 */
export type Timestamp = number;

/**
 * A domain name like "example.com" or "university.edu"
 */
export type Domain = string;

/**
 * Canonical field types represent FormMemory's normalized
 * understanding of what a form field contains.
 *
 * These are the "universal names" that FormMemory uses internally,
 * regardless of how a website labels a field.
 */
export type CanonicalFieldType =
  // ── IDENTITY ──────────────────────────────────────────────
  | 'FIRST_NAME'
  | 'MIDDLE_NAME'
  | 'LAST_NAME'
  | 'FULL_NAME'
  | 'PREFERRED_NAME'
  | 'SUFFIX'
  | 'TITLE'     // Mr., Mrs., Dr., etc.

  // ── CONTACT ───────────────────────────────────────────────
  | 'EMAIL'
  | 'PHONE'
  | 'ALTERNATE_PHONE'
  | 'WEBSITE'

  // ── ADDRESS ───────────────────────────────────────────────
  | 'STREET_ADDRESS'
  | 'ADDRESS_LINE_2'
  | 'CITY'
  | 'STATE'
  | 'PROVINCE'
  | 'POSTAL_CODE'
  | 'COUNTRY'

  // ── EDUCATION ─────────────────────────────────────────────
  | 'UNIVERSITY'
  | 'DEGREE'
  | 'MAJOR'
  | 'MINOR'
  | 'CGPA'
  | 'GRADUATION_YEAR'
  | 'ENROLLMENT_YEAR'
  | 'STUDENT_ID'

  // ── EMPLOYMENT ────────────────────────────────────────────
  | 'COMPANY'
  | 'JOB_TITLE'
  | 'DEPARTMENT'
  | 'EMPLOYMENT_START_DATE'
  | 'EMPLOYMENT_END_DATE'
  | 'WORK_EMAIL'
  | 'WORK_PHONE'

  // ── PERSONAL ──────────────────────────────────────────────
  | 'DATE_OF_BIRTH'
  | 'GENDER'
  | 'NATIONALITY'
  | 'ETHNICITY'
  | 'LANGUAGE'

  // ── IDENTITY DOCUMENTS ────────────────────────────────────
  // These can be stored manually in a profile but are
  // NEVER auto-learned from forms.
  | 'PASSPORT_NUMBER'
  | 'NATIONAL_ID'

  // ── FAMILY / EMERGENCY ────────────────────────────────────
  | 'PARENT_NAME'
  | 'EMERGENCY_CONTACT_NAME'
  | 'EMERGENCY_CONTACT_PHONE'
  | 'EMERGENCY_CONTACT_RELATIONSHIP'

  // ── CUSTOM ────────────────────────────────────────────────
  | 'CUSTOM_FIELD';

/**
 * Groups canonical fields into logical categories.
 * Used for display in the UI.
 */
export type CanonicalFieldCategory =
  | 'identity'
  | 'contact'
  | 'address'
  | 'education'
  | 'employment'
  | 'personal'
  | 'document'
  | 'family'
  | 'custom';

/**
 * Maps each canonical field to its category.
 * Used for organizing the profile UI.
 */
export const CANONICAL_FIELD_CATEGORIES: Record<CanonicalFieldType, CanonicalFieldCategory> = {
  FIRST_NAME: 'identity',
  MIDDLE_NAME: 'identity',
  LAST_NAME: 'identity',
  FULL_NAME: 'identity',
  PREFERRED_NAME: 'identity',
  SUFFIX: 'identity',
  TITLE: 'identity',

  EMAIL: 'contact',
  PHONE: 'contact',
  ALTERNATE_PHONE: 'contact',
  WEBSITE: 'contact',

  STREET_ADDRESS: 'address',
  ADDRESS_LINE_2: 'address',
  CITY: 'address',
  STATE: 'address',
  PROVINCE: 'address',
  POSTAL_CODE: 'address',
  COUNTRY: 'address',

  UNIVERSITY: 'education',
  DEGREE: 'education',
  MAJOR: 'education',
  MINOR: 'education',
  CGPA: 'education',
  GRADUATION_YEAR: 'education',
  ENROLLMENT_YEAR: 'education',
  STUDENT_ID: 'education',

  COMPANY: 'employment',
  JOB_TITLE: 'employment',
  DEPARTMENT: 'employment',
  EMPLOYMENT_START_DATE: 'employment',
  EMPLOYMENT_END_DATE: 'employment',
  WORK_EMAIL: 'employment',
  WORK_PHONE: 'employment',

  DATE_OF_BIRTH: 'personal',
  GENDER: 'personal',
  NATIONALITY: 'personal',
  ETHNICITY: 'personal',
  LANGUAGE: 'personal',

  PASSPORT_NUMBER: 'document',
  NATIONAL_ID: 'document',

  PARENT_NAME: 'family',
  EMERGENCY_CONTACT_NAME: 'family',
  EMERGENCY_CONTACT_PHONE: 'family',
  EMERGENCY_CONTACT_RELATIONSHIP: 'family',

  CUSTOM_FIELD: 'custom',
} as const;

/**
 * Human-readable labels for each canonical field.
 * Used in the UI when displaying field names.
 */
export const CANONICAL_FIELD_LABELS: Record<CanonicalFieldType, string> = {
  FIRST_NAME: 'First Name',
  MIDDLE_NAME: 'Middle Name',
  LAST_NAME: 'Last Name',
  FULL_NAME: 'Full Name',
  PREFERRED_NAME: 'Preferred Name',
  SUFFIX: 'Suffix',
  TITLE: 'Title',
  EMAIL: 'Email Address',
  PHONE: 'Phone Number',
  ALTERNATE_PHONE: 'Alternate Phone',
  WEBSITE: 'Website',
  STREET_ADDRESS: 'Street Address',
  ADDRESS_LINE_2: 'Address Line 2',
  CITY: 'City',
  STATE: 'State',
  PROVINCE: 'Province',
  POSTAL_CODE: 'Postal Code',
  COUNTRY: 'Country',
  UNIVERSITY: 'University',
  DEGREE: 'Degree',
  MAJOR: 'Major / Field of Study',
  MINOR: 'Minor',
  CGPA: 'CGPA / GPA',
  GRADUATION_YEAR: 'Graduation Year',
  ENROLLMENT_YEAR: 'Enrollment Year',
  STUDENT_ID: 'Student ID',
  COMPANY: 'Company / Organization',
  JOB_TITLE: 'Job Title',
  DEPARTMENT: 'Department',
  EMPLOYMENT_START_DATE: 'Employment Start Date',
  EMPLOYMENT_END_DATE: 'Employment End Date',
  WORK_EMAIL: 'Work Email',
  WORK_PHONE: 'Work Phone',
  DATE_OF_BIRTH: 'Date of Birth',
  GENDER: 'Gender',
  NATIONALITY: 'Nationality',
  ETHNICITY: 'Ethnicity',
  LANGUAGE: 'Language',
  PASSPORT_NUMBER: 'Passport Number',
  NATIONAL_ID: 'National ID',
  PARENT_NAME: 'Parent / Guardian Name',
  EMERGENCY_CONTACT_NAME: 'Emergency Contact Name',
  EMERGENCY_CONTACT_PHONE: 'Emergency Contact Phone',
  EMERGENCY_CONTACT_RELATIONSHIP: 'Emergency Contact Relationship',
  CUSTOM_FIELD: 'Custom Field',
} as const;
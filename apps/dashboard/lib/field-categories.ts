/**
 * Field Categories
 *
 * Groups canonical field types into visual categories for the profile UI.
 */

import type { CanonicalFieldType } from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';

export type FieldCategory =
  | 'identity'
  | 'contact'
  | 'address'
  | 'education'
  | 'employment'
  | 'online_presence'
  | 'job_experience'
  | 'compensation'
  | 'availability'
  | 'work_authorization'
  | 'files'
  | 'cover_letter'
  | 'references'
  | 'eeo_demographics'
  | 'legal_questions'
  | 'referral'
  | 'personal'
  | 'family'
  | 'document'
  | 'custom';

export const CATEGORY_LABELS: Record<FieldCategory, string> = {
  identity: 'Identity',
  contact: 'Contact',
  address: 'Address',
  education: 'Education',
  employment: 'Employment',
  online_presence: 'Online Presence',
  job_experience: 'Job Experience',
  compensation: 'Compensation',
  availability: 'Availability & Location',
  work_authorization: 'Work Authorization',
  files: 'Resumes & Files',
  cover_letter: 'Cover Letter & QA',
  references: 'References',
  eeo_demographics: 'EEO & Demographics',
  legal_questions: 'Legal & Compliance',
  referral: 'Referral & Source',
  personal: 'Personal',
  family: 'Family & Emergency',
  document: 'Documents',
  custom: 'Custom',
};

export const CATEGORY_ORDER: FieldCategory[] = [
  'identity',
  'contact',
  'address',
  'education',
  'online_presence',
  'work_authorization',
  'compensation',
  'availability',
  'job_experience',
  'cover_letter',
  'files',
  'references',
  'eeo_demographics',
  'legal_questions',
  'referral',
  'employment',
  'personal',
  'family',
  'document',
  'custom',
];

/**
 * Map canonical fields to their category.
 */
export const FIELD_TO_CATEGORY: Record<string, FieldCategory> = {
  // Identity
  FIRST_NAME: 'identity',
  MIDDLE_NAME: 'identity',
  LAST_NAME: 'identity',
  FULL_NAME: 'identity',
  PREFERRED_NAME: 'identity',
  SUFFIX: 'identity',
  TITLE: 'identity',

  // Contact
  EMAIL: 'contact',
  PHONE: 'contact',
  ALTERNATE_PHONE: 'contact',
  WEBSITE: 'contact',

  // Address
  STREET_ADDRESS: 'address',
  ADDRESS_LINE_2: 'address',
  CITY: 'address',
  STATE: 'address',
  PROVINCE: 'address',
  POSTAL_CODE: 'address',
  COUNTRY: 'address',

  // Education
  UNIVERSITY: 'education',
  DEGREE: 'education',
  MAJOR: 'education',
  MINOR: 'education',
  CGPA: 'education',
  GRADUATION_YEAR: 'education',
  ENROLLMENT_YEAR: 'education',
  STUDENT_ID: 'education',

  // Generic Employment
  COMPANY: 'employment',
  JOB_TITLE: 'employment',
  DEPARTMENT: 'employment',
  EMPLOYMENT_START_DATE: 'employment',
  EMPLOYMENT_END_DATE: 'employment',
  WORK_EMAIL: 'employment',
  WORK_PHONE: 'employment',

  // Personal
  DATE_OF_BIRTH: 'personal',
  NATIONALITY: 'personal',
  GENDER: 'personal',
  ETHNICITY: 'personal',
  LANGUAGE: 'personal',

  // Family
  PARENT_NAME: 'family',
  EMERGENCY_CONTACT_NAME: 'family',
  EMERGENCY_CONTACT_PHONE: 'family',
  EMERGENCY_CONTACT_RELATIONSHIP: 'family',

  // Documents
  PASSPORT_NUMBER: 'document',
  NATIONAL_ID: 'document',

  // ─── Job Application Specifics ─────────────────────────────────────────────

  // Online Presence
  LINKEDIN_URL: 'online_presence',
  GITHUB_URL: 'online_presence',
  PORTFOLIO_URL: 'online_presence',
  PERSONAL_WEBSITE: 'online_presence',
  TWITTER_URL: 'online_presence',
  BEHANCE_URL: 'online_presence',
  DRIBBBLE_URL: 'online_presence',
  STACKOVERFLOW_URL: 'online_presence',
  MEDIUM_URL: 'online_presence',

  // Job Experience
  CURRENT_COMPANY: 'job_experience',
  CURRENT_JOB_TITLE: 'job_experience',
  CURRENT_JOB_START_DATE: 'job_experience',
  CURRENT_JOB_END_DATE: 'job_experience',
  CURRENT_JOB_LOCATION: 'job_experience',
  CURRENT_JOB_DESCRIPTION: 'job_experience',
  REASON_FOR_LEAVING: 'job_experience',
  CURRENTLY_EMPLOYED: 'job_experience',
  PREVIOUS_COMPANY_1: 'job_experience',
  PREVIOUS_JOB_TITLE_1: 'job_experience',
  PREVIOUS_JOB_START_DATE_1: 'job_experience',
  PREVIOUS_JOB_END_DATE_1: 'job_experience',
  PREVIOUS_COMPANY_2: 'job_experience',
  PREVIOUS_JOB_TITLE_2: 'job_experience',
  PREVIOUS_JOB_START_DATE_2: 'job_experience',
  PREVIOUS_JOB_END_DATE_2: 'job_experience',
  PREVIOUS_COMPANY_3: 'job_experience',
  PREVIOUS_JOB_TITLE_3: 'job_experience',
  YEARS_EXPERIENCE: 'job_experience',
  YEARS_MANAGEMENT_EXPERIENCE: 'job_experience',

  // Compensation
  SALARY_EXPECTATION: 'compensation',
  SALARY_EXPECTATION_MIN: 'compensation',
  SALARY_EXPECTATION_MAX: 'compensation',
  CURRENT_SALARY: 'compensation',
  DESIRED_HOURLY_RATE: 'compensation',

  // Availability
  AVAILABLE_START_DATE: 'availability',
  NOTICE_PERIOD: 'availability',
  WILLING_TO_RELOCATE: 'availability',
  PREFERRED_WORK_LOCATION: 'availability',
  REMOTE_PREFERENCE: 'availability',
  WILLING_TO_TRAVEL_PERCENTAGE: 'availability',

  // Work Authorization
  WORK_AUTHORIZATION: 'work_authorization',
  VISA_SPONSORSHIP_REQUIRED: 'work_authorization',
  VISA_STATUS: 'work_authorization',
  AUTHORIZED_TO_WORK_US: 'work_authorization',
  AUTHORIZED_TO_WORK_UK: 'work_authorization',
  AUTHORIZED_TO_WORK_CA: 'work_authorization',
  AUTHORIZED_TO_WORK_EU: 'work_authorization',

  // Files
  RESUME_FILE: 'files',
  COVER_LETTER_FILE: 'files',
  PORTFOLIO_FILE: 'files',
  TRANSCRIPT_FILE: 'files',
  WRITING_SAMPLE_FILE: 'files',

  // Cover Letter
  COVER_LETTER_TEXT: 'cover_letter',
  WHY_INTERESTED_IN_ROLE: 'cover_letter',
  WHY_INTERESTED_IN_COMPANY: 'cover_letter',

  // References
  REFERENCE_1_NAME: 'references',
  REFERENCE_1_EMAIL: 'references',
  REFERENCE_1_PHONE: 'references',
  REFERENCE_1_COMPANY: 'references',
  REFERENCE_1_TITLE: 'references',
  REFERENCE_1_RELATIONSHIP: 'references',
  REFERENCE_2_NAME: 'references',
  REFERENCE_2_EMAIL: 'references',
  REFERENCE_2_PHONE: 'references',
  REFERENCE_3_NAME: 'references',
  REFERENCE_3_EMAIL: 'references',
  REFERENCE_3_PHONE: 'references',

  // EEO Demographics
  GENDER_IDENTITY: 'eeo_demographics',
  RACE_ETHNICITY: 'eeo_demographics',
  VETERAN_STATUS: 'eeo_demographics',
  DISABILITY_STATUS: 'eeo_demographics',
  LGBTQ_STATUS: 'eeo_demographics',
  PRONOUNS: 'eeo_demographics',
  HISPANIC_LATINO: 'eeo_demographics',

  // Legal
  AGE_18_OR_OLDER: 'legal_questions',
  CRIMINAL_HISTORY: 'legal_questions',
  PREVIOUSLY_EMPLOYED_HERE: 'legal_questions',
  RELATED_TO_EMPLOYEE: 'legal_questions',
  NON_COMPETE_AGREEMENT: 'legal_questions',

  // Referral
  REFERRAL_SOURCE: 'referral',
  REFERRED_BY_EMPLOYEE_NAME: 'referral',
  HOW_DID_YOU_HEAR: 'referral',

  // Custom
  CUSTOM_FIELD: 'custom',
};

export function getCategoryForField(field: CanonicalFieldType): FieldCategory {
  return FIELD_TO_CATEGORY[field] ?? 'custom';
}

/**
 * Get all canonical fields belonging to a category.
 */
export function getFieldsInCategory(category: FieldCategory): CanonicalFieldType[] {
  return Object.entries(FIELD_TO_CATEGORY)
    .filter(([, cat]) => cat === category)
    .map(([field]) => field as CanonicalFieldType);
}

/**
 * Field label with fallback.
 */
export function getFieldLabel(field: CanonicalFieldType | string): string {
  return (
    CANONICAL_FIELD_LABELS[field as CanonicalFieldType] ??
    field.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
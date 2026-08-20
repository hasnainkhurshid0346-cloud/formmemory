/**
 * Types related to form field detection and classification.
 *
 * The data flow is:
 *   DOM element
 *     → FieldDescriptor (raw HTML metadata)
 *       → FieldClassification (what does this field mean?)
 *         → FieldMatch (what stored value should fill it?)
 *           → AutofillDecision (should we fill it, and how?)
 *
 * This file also OWNS the CanonicalFieldType vocabulary.
 */

import type { Timestamp, CanonicalFieldCategory } from './common.js';

// ────────────────────────────────────────────────────────────────
// CANONICAL FIELD TYPES
// The universal vocabulary Fyllo uses to describe every field.
// ────────────────────────────────────────────────────────────────

/**
 * Core identity, contact, address, education, personal fields.
 * These are the "classic" autofill fields present in most forms.
 */
export type CoreFieldType =
  // Identity — Names
  | 'FIRST_NAME'
  | 'MIDDLE_NAME'
  | 'LAST_NAME'
  | 'FULL_NAME'
  | 'PREFERRED_NAME'
  | 'SUFFIX'
  | 'TITLE'

  // Contact
  | 'EMAIL'
  | 'PHONE'
  | 'ALTERNATE_PHONE'
  | 'WEBSITE'

  // Address
  | 'STREET_ADDRESS'
  | 'ADDRESS_LINE_2'
  | 'CITY'
  | 'STATE'
  | 'PROVINCE'
  | 'POSTAL_CODE'
  | 'COUNTRY'

  // Education
  | 'UNIVERSITY'
  | 'DEGREE'
  | 'MAJOR'
  | 'MINOR'
  | 'CGPA'
  | 'GRADUATION_YEAR'
  | 'ENROLLMENT_YEAR'
  | 'STUDENT_ID'

  // Generic Employment (kept for backward compatibility)
  | 'COMPANY'
  | 'JOB_TITLE'
  | 'DEPARTMENT'
  | 'EMPLOYMENT_START_DATE'
  | 'EMPLOYMENT_END_DATE'
  | 'WORK_EMAIL'
  | 'WORK_PHONE'

  // Personal
  | 'DATE_OF_BIRTH'
  | 'GENDER'
  | 'NATIONALITY'
  | 'ETHNICITY'
  | 'LANGUAGE'

  // Identity Documents (never auto-learned)
  | 'PASSPORT_NUMBER'
  | 'NATIONAL_ID'

  // Family / Emergency
  | 'PARENT_NAME'
  | 'EMERGENCY_CONTACT_NAME'
  | 'EMERGENCY_CONTACT_PHONE'
  | 'EMERGENCY_CONTACT_RELATIONSHIP'

  // Custom
  | 'CUSTOM_FIELD';

// ═══════════════════════════════════════════════════════════════
// JOB APPLICATION FIELDS (Fyllo v2 — Job Seeker Focus)
// ═══════════════════════════════════════════════════════════════

export type JobApplicationField =
  // Online Presence
  | 'LINKEDIN_URL'
  | 'GITHUB_URL'
  | 'PORTFOLIO_URL'
  | 'PERSONAL_WEBSITE'
  | 'TWITTER_URL'
  | 'BEHANCE_URL'
  | 'DRIBBBLE_URL'
  | 'STACKOVERFLOW_URL'
  | 'MEDIUM_URL'

  // Work Experience (current/most recent)
  | 'CURRENT_COMPANY'
  | 'CURRENT_JOB_TITLE'
  | 'CURRENT_JOB_START_DATE'
  | 'CURRENT_JOB_END_DATE'
  | 'CURRENT_JOB_LOCATION'
  | 'CURRENT_JOB_DESCRIPTION'
  | 'REASON_FOR_LEAVING'
  | 'CURRENTLY_EMPLOYED'

  // Previous Job (up to 3 slots)
  | 'PREVIOUS_COMPANY_1'
  | 'PREVIOUS_JOB_TITLE_1'
  | 'PREVIOUS_JOB_START_DATE_1'
  | 'PREVIOUS_JOB_END_DATE_1'
  | 'PREVIOUS_COMPANY_2'
  | 'PREVIOUS_JOB_TITLE_2'
  | 'PREVIOUS_JOB_START_DATE_2'
  | 'PREVIOUS_JOB_END_DATE_2'
  | 'PREVIOUS_COMPANY_3'
  | 'PREVIOUS_JOB_TITLE_3'

  // Compensation
  | 'SALARY_EXPECTATION'
  | 'SALARY_EXPECTATION_MIN'
  | 'SALARY_EXPECTATION_MAX'
  | 'CURRENT_SALARY'
  | 'DESIRED_HOURLY_RATE'

  // Availability
  | 'AVAILABLE_START_DATE'
  | 'NOTICE_PERIOD'
  | 'WILLING_TO_RELOCATE'
  | 'PREFERRED_WORK_LOCATION'
  | 'REMOTE_PREFERENCE'
  | 'WILLING_TO_TRAVEL_PERCENTAGE'

  // Experience
  | 'YEARS_EXPERIENCE'
  | 'YEARS_MANAGEMENT_EXPERIENCE'

  // Files
  | 'RESUME_FILE'
  | 'COVER_LETTER_FILE'
  | 'PORTFOLIO_FILE'
  | 'TRANSCRIPT_FILE'
  | 'WRITING_SAMPLE_FILE'

  // Cover Letter Text
  | 'COVER_LETTER_TEXT'
  | 'WHY_INTERESTED_IN_ROLE'
  | 'WHY_INTERESTED_IN_COMPANY'

  // References
  | 'REFERENCE_1_NAME'
  | 'REFERENCE_1_EMAIL'
  | 'REFERENCE_1_PHONE'
  | 'REFERENCE_1_COMPANY'
  | 'REFERENCE_1_TITLE'
  | 'REFERENCE_1_RELATIONSHIP'
  | 'REFERENCE_2_NAME'
  | 'REFERENCE_2_EMAIL'
  | 'REFERENCE_2_PHONE'
  | 'REFERENCE_3_NAME'
  | 'REFERENCE_3_EMAIL'
  | 'REFERENCE_3_PHONE'

  // Work Authorization (LEGAL — high stakes)
  | 'WORK_AUTHORIZATION'
  | 'VISA_SPONSORSHIP_REQUIRED'
  | 'VISA_STATUS'
  | 'AUTHORIZED_TO_WORK_US'
  | 'AUTHORIZED_TO_WORK_UK'
  | 'AUTHORIZED_TO_WORK_CA'
  | 'AUTHORIZED_TO_WORK_EU'

  // EEO / Demographics
  | 'GENDER_IDENTITY'
  | 'RACE_ETHNICITY'
  | 'VETERAN_STATUS'
  | 'DISABILITY_STATUS'
  | 'LGBTQ_STATUS'
  | 'PRONOUNS'
  | 'HISPANIC_LATINO'

  // Legal Questions
  | 'AGE_18_OR_OLDER'
  | 'CRIMINAL_HISTORY'
  | 'PREVIOUSLY_EMPLOYED_HERE'
  | 'RELATED_TO_EMPLOYEE'
  | 'NON_COMPETE_AGREEMENT'

  // Referral
  | 'REFERRAL_SOURCE'
  | 'REFERRED_BY_EMPLOYEE_NAME'
  | 'HOW_DID_YOU_HEAR'

  // Additional
  | 'DESIRED_ROLE'
  | 'GOVERNMENT_CLEARANCE_LEVEL'
  | 'DRIVERS_LICENSE'
  | 'DRIVERS_LICENSE_STATE';

/**
 * The complete union of all canonical field types Fyllo understands.
 * This is the vocabulary the entire system speaks.
 */
export type CanonicalFieldType = CoreFieldType | JobApplicationField;

// ────────────────────────────────────────────────────────────────
// CATEGORY MAP (extended with job-app categories)
// ────────────────────────────────────────────────────────────────

export const CANONICAL_FIELD_CATEGORIES: Record<CanonicalFieldType, CanonicalFieldCategory> = {
  // Core identity
  FIRST_NAME: 'identity',
  MIDDLE_NAME: 'identity',
  LAST_NAME: 'identity',
  FULL_NAME: 'identity',
  PREFERRED_NAME: 'identity',
  SUFFIX: 'identity',
  TITLE: 'identity',

  // Core contact
  EMAIL: 'contact',
  PHONE: 'contact',
  ALTERNATE_PHONE: 'contact',
  WEBSITE: 'contact',

  // Core address
  STREET_ADDRESS: 'address',
  ADDRESS_LINE_2: 'address',
  CITY: 'address',
  STATE: 'address',
  PROVINCE: 'address',
  POSTAL_CODE: 'address',
  COUNTRY: 'address',

  // Core education
  UNIVERSITY: 'education',
  DEGREE: 'education',
  MAJOR: 'education',
  MINOR: 'education',
  CGPA: 'education',
  GRADUATION_YEAR: 'education',
  ENROLLMENT_YEAR: 'education',
  STUDENT_ID: 'education',

  // Core generic employment
  COMPANY: 'employment',
  JOB_TITLE: 'employment',
  DEPARTMENT: 'employment',
  EMPLOYMENT_START_DATE: 'employment',
  EMPLOYMENT_END_DATE: 'employment',
  WORK_EMAIL: 'employment',
  WORK_PHONE: 'employment',

  // Core personal
  DATE_OF_BIRTH: 'personal',
  GENDER: 'personal',
  NATIONALITY: 'personal',
  ETHNICITY: 'personal',
  LANGUAGE: 'personal',

  // Documents
  PASSPORT_NUMBER: 'document',
  NATIONAL_ID: 'document',

  // Family
  PARENT_NAME: 'family',
  EMERGENCY_CONTACT_NAME: 'family',
  EMERGENCY_CONTACT_PHONE: 'family',
  EMERGENCY_CONTACT_RELATIONSHIP: 'family',

  // Custom
  CUSTOM_FIELD: 'custom',

  // ─── Job Application ──────────────────────────────────────────

  // Online presence
  LINKEDIN_URL: 'online_presence',
  GITHUB_URL: 'online_presence',
  PORTFOLIO_URL: 'online_presence',
  PERSONAL_WEBSITE: 'online_presence',
  TWITTER_URL: 'online_presence',
  BEHANCE_URL: 'online_presence',
  DRIBBBLE_URL: 'online_presence',
  STACKOVERFLOW_URL: 'online_presence',
  MEDIUM_URL: 'online_presence',

  // Job experience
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

  // Files
  RESUME_FILE: 'files',
  COVER_LETTER_FILE: 'files',
  PORTFOLIO_FILE: 'files',
  TRANSCRIPT_FILE: 'files',
  WRITING_SAMPLE_FILE: 'files',

  // Cover letter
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

  // Work authorization
  WORK_AUTHORIZATION: 'work_authorization',
  VISA_SPONSORSHIP_REQUIRED: 'work_authorization',
  VISA_STATUS: 'work_authorization',
  AUTHORIZED_TO_WORK_US: 'work_authorization',
  AUTHORIZED_TO_WORK_UK: 'work_authorization',
  AUTHORIZED_TO_WORK_CA: 'work_authorization',
  AUTHORIZED_TO_WORK_EU: 'work_authorization',

  // EEO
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

  // Additional job
  DESIRED_ROLE: 'job_additional',
  GOVERNMENT_CLEARANCE_LEVEL: 'job_additional',
  DRIVERS_LICENSE: 'job_additional',
  DRIVERS_LICENSE_STATE: 'job_additional',
} as const;

// ────────────────────────────────────────────────────────────────
// HUMAN-READABLE LABELS
// ────────────────────────────────────────────────────────────────

export const CANONICAL_FIELD_LABELS: Record<CanonicalFieldType, string> = {
  // Core identity
  FIRST_NAME: 'First Name',
  MIDDLE_NAME: 'Middle Name',
  LAST_NAME: 'Last Name',
  FULL_NAME: 'Full Name',
  PREFERRED_NAME: 'Preferred Name',
  SUFFIX: 'Suffix',
  TITLE: 'Title',

  // Core contact
  EMAIL: 'Email Address',
  PHONE: 'Phone Number',
  ALTERNATE_PHONE: 'Alternate Phone',
  WEBSITE: 'Website',

  // Core address
  STREET_ADDRESS: 'Street Address',
  ADDRESS_LINE_2: 'Address Line 2',
  CITY: 'City',
  STATE: 'State',
  PROVINCE: 'Province',
  POSTAL_CODE: 'Postal Code',
  COUNTRY: 'Country',

  // Core education
  UNIVERSITY: 'University',
  DEGREE: 'Degree',
  MAJOR: 'Major / Field of Study',
  MINOR: 'Minor',
  CGPA: 'CGPA / GPA',
  GRADUATION_YEAR: 'Graduation Year',
  ENROLLMENT_YEAR: 'Enrollment Year',
  STUDENT_ID: 'Student ID',

  // Core employment
  COMPANY: 'Company / Organization',
  JOB_TITLE: 'Job Title',
  DEPARTMENT: 'Department',
  EMPLOYMENT_START_DATE: 'Employment Start Date',
  EMPLOYMENT_END_DATE: 'Employment End Date',
  WORK_EMAIL: 'Work Email',
  WORK_PHONE: 'Work Phone',

  // Core personal
  DATE_OF_BIRTH: 'Date of Birth',
  GENDER: 'Gender',
  NATIONALITY: 'Nationality',
  ETHNICITY: 'Ethnicity',
  LANGUAGE: 'Language',

  // Documents
  PASSPORT_NUMBER: 'Passport Number',
  NATIONAL_ID: 'National ID',

  // Family
  PARENT_NAME: 'Parent / Guardian Name',
  EMERGENCY_CONTACT_NAME: 'Emergency Contact Name',
  EMERGENCY_CONTACT_PHONE: 'Emergency Contact Phone',
  EMERGENCY_CONTACT_RELATIONSHIP: 'Emergency Contact Relationship',

  // Custom
  CUSTOM_FIELD: 'Custom Field',

  // ─── Job Application ──────────────────────────────────────────

  // Online presence
  LINKEDIN_URL: 'LinkedIn URL',
  GITHUB_URL: 'GitHub URL',
  PORTFOLIO_URL: 'Portfolio URL',
  PERSONAL_WEBSITE: 'Personal Website',
  TWITTER_URL: 'Twitter / X URL',
  BEHANCE_URL: 'Behance URL',
  DRIBBBLE_URL: 'Dribbble URL',
  STACKOVERFLOW_URL: 'Stack Overflow URL',
  MEDIUM_URL: 'Medium URL',

  // Job experience
  CURRENT_COMPANY: 'Current Company',
  CURRENT_JOB_TITLE: 'Current Job Title',
  CURRENT_JOB_START_DATE: 'Current Job Start Date',
  CURRENT_JOB_END_DATE: 'Current Job End Date',
  CURRENT_JOB_LOCATION: 'Current Job Location',
  CURRENT_JOB_DESCRIPTION: 'Current Job Description',
  REASON_FOR_LEAVING: 'Reason for Leaving',
  CURRENTLY_EMPLOYED: 'Currently Employed',
  PREVIOUS_COMPANY_1: 'Previous Company (1)',
  PREVIOUS_JOB_TITLE_1: 'Previous Job Title (1)',
  PREVIOUS_JOB_START_DATE_1: 'Previous Job Start Date (1)',
  PREVIOUS_JOB_END_DATE_1: 'Previous Job End Date (1)',
  PREVIOUS_COMPANY_2: 'Previous Company (2)',
  PREVIOUS_JOB_TITLE_2: 'Previous Job Title (2)',
  PREVIOUS_JOB_START_DATE_2: 'Previous Job Start Date (2)',
  PREVIOUS_JOB_END_DATE_2: 'Previous Job End Date (2)',
  PREVIOUS_COMPANY_3: 'Previous Company (3)',
  PREVIOUS_JOB_TITLE_3: 'Previous Job Title (3)',
  YEARS_EXPERIENCE: 'Years of Experience',
  YEARS_MANAGEMENT_EXPERIENCE: 'Years of Management Experience',

  // Compensation
  SALARY_EXPECTATION: 'Salary Expectation',
  SALARY_EXPECTATION_MIN: 'Salary Expectation (Min)',
  SALARY_EXPECTATION_MAX: 'Salary Expectation (Max)',
  CURRENT_SALARY: 'Current Salary',
  DESIRED_HOURLY_RATE: 'Desired Hourly Rate',

  // Availability
  AVAILABLE_START_DATE: 'Available Start Date',
  NOTICE_PERIOD: 'Notice Period',
  WILLING_TO_RELOCATE: 'Willing to Relocate',
  PREFERRED_WORK_LOCATION: 'Preferred Work Location',
  REMOTE_PREFERENCE: 'Remote Work Preference',
  WILLING_TO_TRAVEL_PERCENTAGE: 'Willing to Travel (%)',

  // Files
  RESUME_FILE: 'Resume / CV',
  COVER_LETTER_FILE: 'Cover Letter File',
  PORTFOLIO_FILE: 'Portfolio File',
  TRANSCRIPT_FILE: 'Transcript',
  WRITING_SAMPLE_FILE: 'Writing Sample',

  // Cover letter
  COVER_LETTER_TEXT: 'Cover Letter',
  WHY_INTERESTED_IN_ROLE: 'Why Interested in Role',
  WHY_INTERESTED_IN_COMPANY: 'Why Interested in Company',

  // References
  REFERENCE_1_NAME: 'Reference 1 — Name',
  REFERENCE_1_EMAIL: 'Reference 1 — Email',
  REFERENCE_1_PHONE: 'Reference 1 — Phone',
  REFERENCE_1_COMPANY: 'Reference 1 — Company',
  REFERENCE_1_TITLE: 'Reference 1 — Title',
  REFERENCE_1_RELATIONSHIP: 'Reference 1 — Relationship',
  REFERENCE_2_NAME: 'Reference 2 — Name',
  REFERENCE_2_EMAIL: 'Reference 2 — Email',
  REFERENCE_2_PHONE: 'Reference 2 — Phone',
  REFERENCE_3_NAME: 'Reference 3 — Name',
  REFERENCE_3_EMAIL: 'Reference 3 — Email',
  REFERENCE_3_PHONE: 'Reference 3 — Phone',

  // Work authorization
  WORK_AUTHORIZATION: 'Work Authorization',
  VISA_SPONSORSHIP_REQUIRED: 'Visa Sponsorship Required',
  VISA_STATUS: 'Visa Status',
  AUTHORIZED_TO_WORK_US: 'Authorized to Work in US',
  AUTHORIZED_TO_WORK_UK: 'Authorized to Work in UK',
  AUTHORIZED_TO_WORK_CA: 'Authorized to Work in Canada',
  AUTHORIZED_TO_WORK_EU: 'Authorized to Work in EU',

  // EEO
  GENDER_IDENTITY: 'Gender Identity',
  RACE_ETHNICITY: 'Race / Ethnicity',
  VETERAN_STATUS: 'Veteran Status',
  DISABILITY_STATUS: 'Disability Status',
  LGBTQ_STATUS: 'LGBTQ+ Status',
  PRONOUNS: 'Pronouns',
  HISPANIC_LATINO: 'Hispanic / Latino',

  // Legal
  AGE_18_OR_OLDER: 'Age 18 or Older',
  CRIMINAL_HISTORY: 'Criminal History',
  PREVIOUSLY_EMPLOYED_HERE: 'Previously Employed Here',
  RELATED_TO_EMPLOYEE: 'Related to Current Employee',
  NON_COMPETE_AGREEMENT: 'Non-Compete Agreement',

  // Referral
  REFERRAL_SOURCE: 'Referral Source',
  REFERRED_BY_EMPLOYEE_NAME: 'Referred By (Employee Name)',
  HOW_DID_YOU_HEAR: 'How Did You Hear About Us',

  // Additional
  DESIRED_ROLE: 'Desired Role',
  GOVERNMENT_CLEARANCE_LEVEL: 'Government Clearance Level',
  DRIVERS_LICENSE: "Driver's License",
  DRIVERS_LICENSE_STATE: "Driver's License State",
} as const;

// ────────────────────────────────────────────────────────────────
// FIELD DESCRIPTOR
// Raw metadata extracted from a DOM element.
// Created by the Form Detector.
// ────────────────────────────────────────────────────────────────

/**
 * All metadata we can extract from a single form field.
 *
 * We extract as much information as possible because any one
 * attribute might be misleading or missing. The intelligence
 * engine uses all of these together.
 */
export interface FieldDescriptor {
  /** Our internal ID for tracking this field */
  id: string;

  /** CSS selector to locate this element in the DOM */
  selector: string;

  /** The element's id attribute */
  htmlId: string | null;

  /** The element's name attribute */
  htmlName: string | null;

  /**
   * The input type attribute.
   * Examples: 'text', 'email', 'tel', 'date', 'password', 'select'
   */
  htmlType: string;

  /**
   * The autocomplete attribute value.
   * This is the most reliable signal when present.
   * Examples: 'email', 'given-name', 'postal-code', 'new-password'
   */
  autocomplete: string | null;

  /** Text content of the associated <label> element */
  label: string | null;

  /** The placeholder attribute text */
  placeholder: string | null;

  /** The aria-label attribute */
  ariaLabel: string | null;

  /** Text of elements referenced by aria-describedby */
  ariaDescribedBy: string | null;

  /** The id of the parent <form> element, if any */
  formId: string | null;

  /** The name attribute of the parent <form> element */
  formName: string | null;

  /**
   * The action attribute of the parent form.
   * Gives context about what the form does.
   */
  formAction: string | null;

  /** Current page URL */
  pageUrl: string;

  /** Current domain (e.g., 'university.edu') */
  domain: string;

  /**
   * Text nodes near this field.
   * Useful for fields without explicit labels.
   */
  nearbyText: string[];

  /**
   * Legend text of the nearest <fieldset> ancestor.
   * E.g., "Education Information" for a group of education fields.
   */
  parentSectionLabel: string | null;

  /**
   * Pre-classified as sensitive by the Safety Engine.
   * If true, this field is blocked from learning/autofill.
   */
  isSensitive: boolean;

  /** Unix timestamp when this field was detected */
  detectedAt: Timestamp;

  /**
   * Whether this field is currently visible.
   * Hidden fields in multi-step forms should not be filled.
   */
  isVisible: boolean;

  /**
   * Whether this field is inside a Shadow DOM.
   * Affects how we interact with it.
   */
  isInShadowDom: boolean;
}

// ────────────────────────────────────────────────────────────────
// FIELD CLASSIFICATION
// The output of the Field Intelligence Engine.
// ────────────────────────────────────────────────────────────────

/**
 * The classification level that resolved this field.
 * Lower numbers are more deterministic and reliable.
 */
export type ClassificationLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * The kind of signal that produced a classification reason.
 * Kept intentionally small and behavioral — NOT tied to canonical
 * field types. (Canonical field types live in CanonicalFieldType.)
 */
export type ClassificationReasonType =
  | 'html_type'
  | 'autocomplete'
  | 'exact_name_match'
  | 'fuzzy_name_match'
  | 'label_match'
  | 'placeholder_match'
  | 'aria_label_match'
  | 'context_match'
  | 'section_match'
  | 'learned_alias'
  | 'user_correction'
  | 'ai_classification'
  | 'domain_pattern';

/**
 * A single reason contributing to a classification decision.
 * Used for transparency ("Why did FormMemory fill this?")
 * and for debugging.
 */
export interface ClassificationReason {
  /** What type of signal contributed this reason */
  type: ClassificationReasonType;

  /** Human-readable description of this reason */
  description: string;

  /**
   * How much this reason contributed to the total confidence.
   * Contributions sum to approximately the total confidence score.
   */
  contribution: number;
}

/**
 * The result of classifying a single field.
 * Output of the Field Intelligence Engine.
 */
export interface FieldClassification {
  /** Links back to the FieldDescriptor that was classified */
  fieldDescriptorId: string;

  /**
   * Our best guess at what canonical field type this is.
   * 'UNKNOWN' means we couldn't classify it.
   */
  canonicalField: CanonicalFieldType | 'UNKNOWN';

  /**
   * How confident we are in this classification.
   * 0.0 = no confidence, 1.0 = absolute certainty
   */
  confidence: number;

  /** All the reasons that contributed to this decision */
  reasons: ClassificationReason[];

  /** The classification level that produced the final answer */
  resolvedAtLevel: ClassificationLevel | null;

  /**
   * Alternative interpretations, in descending confidence order.
   * Useful when confidence is borderline.
   */
  alternatives: Array<{
    canonicalField: CanonicalFieldType;
    confidence: number;
  }>;

  /** Whether the Safety Engine has flagged this as sensitive */
  isSensitive: boolean;

  /** Whether learning is allowed for this field */
  shouldLearn: boolean;

  /** Whether autofill is allowed for this field */
  shouldAutofill: boolean;
}
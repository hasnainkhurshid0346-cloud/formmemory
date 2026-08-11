/**
 * Field Categories
 *
 * Groups canonical field types into visual categories for the profile UI.
 * Same taxonomy as the extension — kept manually in sync for now
 * (Stage 27 sync will use the shared types package properly).
 */

import type { CanonicalFieldType } from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';

export type FieldCategory =
  | 'identity'
  | 'contact'
  | 'address'
  | 'education'
  | 'employment'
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
  'employment',
  'personal',
  'family',
  'document',
  'custom',
];

/**
 * Map canonical fields to their category.
 * Add new fields here as we add them to the taxonomy.
 */
export const FIELD_TO_CATEGORY: Record<string, FieldCategory> = {
  // Identity
  FIRST_NAME: 'identity',
  MIDDLE_NAME: 'identity',
  LAST_NAME: 'identity',
  FULL_NAME: 'identity',
  PREFERRED_NAME: 'identity',

  // Contact
  EMAIL: 'contact',
  PHONE: 'contact',
  ALTERNATE_PHONE: 'contact',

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
  CGPA: 'education',
  GRADUATION_YEAR: 'education',
  STUDENT_ID: 'education',

  // Employment
  COMPANY: 'employment',
  JOB_TITLE: 'employment',
  START_DATE: 'employment',
  END_DATE: 'employment',

  // Personal
  DATE_OF_BIRTH: 'personal',
  NATIONALITY: 'personal',
  GENDER: 'personal',

  // Family
  PARENT_NAME: 'family',
  EMERGENCY_CONTACT_NAME: 'family',
  EMERGENCY_CONTACT_PHONE: 'family',

  // Documents
  PASSPORT_NUMBER: 'document',
  NATIONAL_ID: 'document',
  DRIVERS_LICENSE: 'document',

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
/**
 * Zod schemas for profile data.
 *
 * These schemas validate data at runtime — before saving to storage,
 * before syncing to Supabase, and before importing user data.
 *
 * Zod serves two purposes:
 * 1. Runtime validation: catch bad data before it enters the system
 * 2. Type inference: we can derive TypeScript types from Zod schemas,
 *    ensuring the types and validation are always in sync
 */

import { z } from 'zod';

// ────────────────────────────────────────────────────────────────
// CANONICAL FIELDS
// Validate that a canonical field value is one we recognize.
// ────────────────────────────────────────────────────────────────

export const canonicalFieldSchema = z.enum([
  'FIRST_NAME', 'MIDDLE_NAME', 'LAST_NAME', 'FULL_NAME',
  'PREFERRED_NAME', 'SUFFIX', 'TITLE',
  'EMAIL', 'PHONE', 'ALTERNATE_PHONE', 'WEBSITE',
  'STREET_ADDRESS', 'ADDRESS_LINE_2', 'CITY', 'STATE',
  'PROVINCE', 'POSTAL_CODE', 'COUNTRY',
  'UNIVERSITY', 'DEGREE', 'MAJOR', 'MINOR', 'CGPA',
  'GRADUATION_YEAR', 'ENROLLMENT_YEAR', 'STUDENT_ID',
  'COMPANY', 'JOB_TITLE', 'DEPARTMENT',
  'EMPLOYMENT_START_DATE', 'EMPLOYMENT_END_DATE',
  'WORK_EMAIL', 'WORK_PHONE',
  'DATE_OF_BIRTH', 'GENDER', 'NATIONALITY', 'ETHNICITY', 'LANGUAGE',
  'PASSPORT_NUMBER', 'NATIONAL_ID',
  'PARENT_NAME', 'EMERGENCY_CONTACT_NAME',
  'EMERGENCY_CONTACT_PHONE', 'EMERGENCY_CONTACT_RELATIONSHIP',
  'CUSTOM_FIELD',
]);

// ────────────────────────────────────────────────────────────────
// PROFILE FIELD
// ────────────────────────────────────────────────────────────────

export const createProfileFieldSchema = z.object({
  /**
   * canonicalField must be one of our recognized types.
   * This prevents saving unknown field types.
   */
  canonicalField: canonicalFieldSchema,

  /**
   * value must be a non-empty string.
   * Max 10,000 characters to prevent abuse.
   */
  value: z
    .string()
    .min(1, 'Value cannot be empty')
    .max(10_000, 'Value is too long'),

  /**
   * Optional label for when multiple values of same type exist.
   * Example: "Personal", "Work", "University"
   */
  label: z
    .string()
    .max(100, 'Label is too long')
    .nullable()
    .optional(),

  isPreferred: z.boolean().optional().default(false),

  metadata: z.record(z.unknown()).optional().default({}),
});

export const updateProfileFieldSchema = createProfileFieldSchema.partial();

// ────────────────────────────────────────────────────────────────
// PROFILE
// ────────────────────────────────────────────────────────────────

export const createProfileSchema = z.object({
  name: z
    .string()
    .min(1, 'Profile name cannot be empty')
    .max(100, 'Profile name is too long'),

  description: z
    .string()
    .max(500, 'Description is too long')
    .nullable()
    .optional(),

  isDefault: z.boolean().optional().default(false),
});

export const updateProfileSchema = createProfileSchema.partial();

// ────────────────────────────────────────────────────────────────
// DOMAIN PERMISSION
// ────────────────────────────────────────────────────────────────

export const domainPermissionSchema = z.object({
  /**
   * Domain must look like a real domain.
   * We allow subdomains but not full URLs.
   *
   * Valid:   "example.com", "www.example.com", "app.university.edu"
   * Invalid: "https://example.com", "example.com/path"
   */
  domain: z
    .string()
    .min(3, 'Domain is too short')
    .max(253, 'Domain is too long')
    .regex(
      /^([a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
      'Must be a valid domain name (e.g., example.com)'
    ),

  permission: z.enum(['allow', 'ask', 'block']),
});

// ────────────────────────────────────────────────────────────────
// USER PREFERENCES
// ────────────────────────────────────────────────────────────────

export const userPreferencesSchema = z.object({
  autofillMode: z.enum(['manual', 'suggest', 'smart']),
  learningEnabled: z.boolean(),
  formRecoveryEnabled: z.boolean(),
  recoveryExpirationHours: z.number().int().min(1).max(168), // 1 hour to 1 week
  syncEnabled: z.boolean(),
  safeMode: z.boolean(),
  aiEnabled: z.boolean(),
  debugMode: z.boolean(),
});

// ────────────────────────────────────────────────────────────────
// DATA IMPORT
// ────────────────────────────────────────────────────────────────

/**
 * Schema for validating imported profile data.
 * Used when users import JSON/CSV data.
 */
export const importedProfileSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).nullable().optional(),
  fields: z.array(
    z.object({
      canonicalField: canonicalFieldSchema,
      value: z.string().min(1).max(10_000),
      label: z.string().max(100).nullable().optional(),
    })
  ),
});

export const importDataSchema = z.object({
  version: z.literal('1'),
  exportedAt: z.string().datetime(),
  profiles: z.array(importedProfileSchema),
});

// ────────────────────────────────────────────────────────────────
// TYPE INFERENCE
// Derive TypeScript types from Zod schemas.
// This ensures our runtime validation matches our TypeScript types.
// ────────────────────────────────────────────────────────────────

export type CreateProfileFieldInput = z.infer<typeof createProfileFieldSchema>;
export type UpdateProfileFieldInput = z.infer<typeof updateProfileFieldSchema>;
export type CreateProfileInput = z.infer<typeof createProfileSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type DomainPermissionInput = z.infer<typeof domainPermissionSchema>;
export type UserPreferencesInput = z.infer<typeof userPreferencesSchema>;
export type ImportDataInput = z.infer<typeof importDataSchema>;
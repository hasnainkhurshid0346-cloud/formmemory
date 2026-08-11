/**
 * Zod schemas for field classification data.
 *
 * These validate the data produced by our intelligence engines
 * before it is used or stored.
 */

import { z } from 'zod';
import { canonicalFieldSchema } from './profileSchema.js';

export const fieldAliasSchema = z.object({
  aliasText: z.string().min(1).max(200),
  normalizedText: z.string().min(1).max(200),
  canonicalField: canonicalFieldSchema,
  confidence: z.number().min(0).max(1),
  source: z.enum(['builtin', 'learned', 'user']),
  domain: z.string().nullable().optional(),
});

export const fieldCorrectionSchema = z.object({
  originalAlias: z.string().min(1).max(200),
  originalClassification: z.union([canonicalFieldSchema, z.literal('UNKNOWN')]),
  correctedField: canonicalFieldSchema,
  domain: z.string().nullable().optional(),
});

export type FieldAliasInput = z.infer<typeof fieldAliasSchema>;
export type FieldCorrectionInput = z.infer<typeof fieldCorrectionSchema>;
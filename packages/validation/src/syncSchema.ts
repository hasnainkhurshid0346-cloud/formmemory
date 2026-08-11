/**
 * Zod schemas for sync payloads.
 *
 * These validate data going to and coming from Supabase sync.
 * Because sync data may arrive from other devices, validation
 * is especially important here.
 */

import { z } from 'zod';

export const syncPayloadSchema = z.object({
  entityType: z.enum([
    'profile',
    'profile_field',
    'field_alias',
    'field_correction',
    'form_session',
    'domain_permission',
    'user_preferences',
  ]),
  entityId: z.string().uuid(),
  operation: z.enum(['INSERT', 'UPDATE', 'DELETE']),
  encryptedPayload: z.string().min(1),
  deviceId: z.string().uuid(),
  syncVersion: z.number().int().positive(),
});

export const conflictResolutionSchema = z.object({
  entityId: z.string().uuid(),
  resolution: z.enum(['use_local', 'use_remote', 'keep_both']),
});

export type SyncPayloadInput = z.infer<typeof syncPayloadSchema>;
export type ConflictResolutionInput = z.infer<typeof conflictResolutionSchema>;
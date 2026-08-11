'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createHash } from 'crypto';

function hashValue(value: string): string {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

// ─── Create field ──────────────────────────────────────────────────────────

export async function createField(
  profileId: string,
  canonicalField: string,
  value: string,
  label: string | null,
  isPreferred: boolean
) {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    return { error: 'Value is required.' };
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  // If this is marked preferred, unpreferred all others of the same type
  if (isPreferred) {
    await supabase
      .from('profile_fields')
      .update({ is_preferred: false })
      .eq('profile_id', profileId)
      .eq('canonical_field', canonicalField)
      .is('deleted_at', null);
  }

  const { error } = await supabase.from('profile_fields').insert({
    profile_id: profileId,
    user_id: user.id,
    canonical_field: canonicalField,
    label: label?.trim() || null,
    encrypted_value: trimmedValue, // plaintext for now; encrypted in Stage 27
    value_hash: hashValue(trimmedValue),
    is_preferred: isPreferred,
  });

  if (error) {
    if (error.code === '23505') {
      return { error: 'This value is already saved.' };
    }
    return { error: error.message };
  }

  revalidatePath(`/profiles/${profileId}`);
  return { success: true };
}

// ─── Update field ──────────────────────────────────────────────────────────

export async function updateField(
  fieldId: string,
  profileId: string,
  value: string,
  label: string | null,
  isPreferred: boolean,
  canonicalField: string
) {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    return { error: 'Value is required.' };
  }

  const supabase = createClient();

  // If marked preferred, unpreferred siblings
  if (isPreferred) {
    await supabase
      .from('profile_fields')
      .update({ is_preferred: false })
      .eq('profile_id', profileId)
      .eq('canonical_field', canonicalField)
      .neq('id', fieldId)
      .is('deleted_at', null);
  }

  const { error } = await supabase
    .from('profile_fields')
    .update({
      encrypted_value: trimmedValue,
      value_hash: hashValue(trimmedValue),
      label: label?.trim() || null,
      is_preferred: isPreferred,
      updated_at: new Date().toISOString(),
    })
    .eq('id', fieldId);

  if (error) return { error: error.message };

  revalidatePath(`/profiles/${profileId}`);
  return { success: true };
}

// ─── Delete field (soft) ───────────────────────────────────────────────────

export async function deleteField(fieldId: string, profileId: string) {
  const supabase = createClient();

  const { error } = await supabase
    .from('profile_fields')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', fieldId);

  if (error) return { error: error.message };

  revalidatePath(`/profiles/${profileId}`);
  return { success: true };
}
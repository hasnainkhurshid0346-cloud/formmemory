'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// ─── Create ────────────────────────────────────────────────────────────────

export async function createProfile(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();

  if (!name) {
    return { error: 'Profile name is required.' };
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const { data, error } = await supabase
    .from('profiles')
    .insert({
      user_id: user.id,
      name,
      description: description || null,
      is_default: false,
    })
    .select('id')
    .single();

  if (error) {
    return { error: error.message };
  }

  revalidatePath('/profiles');
  return { success: true, id: data.id };
}

// ─── Rename ────────────────────────────────────────────────────────────────

export async function renameProfile(id: string, name: string, description: string | null) {
  const trimmedName = name.trim();
  if (!trimmedName) {
    return { error: 'Profile name is required.' };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      name: trimmedName,
      description: description?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) return { error: error.message };

  revalidatePath('/profiles');
  revalidatePath(`/profiles/${id}`);
  return { success: true };
}

// ─── Delete (soft) ─────────────────────────────────────────────────────────

export async function deleteProfile(id: string) {
  const supabase = createClient();

  // Check if this is the last profile — don't allow deleting all
  const { data: allProfiles } = await supabase
    .from('profiles')
    .select('id')
    .is('deleted_at', null);

  if (allProfiles && allProfiles.length <= 1) {
    return { error: 'You must have at least one profile.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);

  if (error) return { error: error.message };

  revalidatePath('/profiles');
  redirect('/profiles');
}
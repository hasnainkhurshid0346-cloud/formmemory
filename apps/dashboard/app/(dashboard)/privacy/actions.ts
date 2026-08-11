'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// ─── Delete specific data categories ───────────────────────────────────────

export async function deleteAllProfileFields() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const { error } = await supabase
    .from('profile_fields')
    .update({ deleted_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('deleted_at', null);

  if (error) return { error: error.message };

  revalidatePath('/privacy');
  revalidatePath('/profiles');
  return { success: true };
}

export async function deleteAllLearnedData() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const [aliasResult, correctionResult] = await Promise.all([
    supabase.from('field_aliases').delete().eq('user_id', user.id),
    supabase.from('field_corrections').delete().eq('user_id', user.id),
  ]);

  if (aliasResult.error) return { error: aliasResult.error.message };
  if (correctionResult.error) return { error: correctionResult.error.message };

  revalidatePath('/privacy');
  return { success: true };
}

export async function deleteAllFormSessions() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const { error } = await supabase
    .from('form_sessions')
    .delete()
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/privacy');
  revalidatePath('/forms');
  return { success: true };
}

export async function deleteAllDomainPermissions() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const { error } = await supabase
    .from('domain_permissions')
    .delete()
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/privacy');
  revalidatePath('/websites');
  return { success: true };
}

// ─── Delete entire account ─────────────────────────────────────────────────

/**
 * Delete the current user's account.
 *
 * Note: We cannot fully delete auth.users from a client-side context
 * because it requires the service_role key. What we CAN do:
 *   1. Mark all user data as deleted (cascade via foreign keys)
 *   2. Sign the user out
 *   3. Redirect them to /login
 *
 * In production, this would trigger an Edge Function using service_role
 * to fully delete the auth.users row. For MVP, marking data + signing
 * out is sufficient — the user's data is inaccessible.
 *
 * A followup Edge Function will handle full deletion (Stage 66 in the
 * original roadmap).
 */
export async function deleteAccount(confirmEmail: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { error: 'Not authenticated.' };

  if (confirmEmail.trim().toLowerCase() !== (user.email ?? '').toLowerCase()) {
    return { error: 'Email confirmation does not match.' };
  }

  // Wipe all data via cascade-friendly deletes
  const userId = user.id;

  await Promise.all([
    supabase.from('profile_fields').delete().eq('user_id', userId),
    supabase.from('field_aliases').delete().eq('user_id', userId),
    supabase.from('field_corrections').delete().eq('user_id', userId),
    supabase.from('form_sessions').delete().eq('user_id', userId),
    supabase.from('form_field_snapshots').delete().eq('user_id', userId),
    supabase.from('domain_permissions').delete().eq('user_id', userId),
    supabase.from('devices').delete().eq('user_id', userId),
    supabase.from('sync_records').delete().eq('user_id', userId),
  ]);

  // Delete profiles last (has cascading children already removed)
  await supabase.from('profiles').delete().eq('user_id', userId);

  // Sign out the user
  await supabase.auth.signOut();

  // Redirect to login
  redirect('/login?deleted=true');
}
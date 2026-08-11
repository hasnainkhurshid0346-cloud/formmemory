'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

type Permission = 'allow' | 'ask' | 'block';

function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function isValidDomain(domain: string): boolean {
  return /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain);
}

// ─── Add ───────────────────────────────────────────────────────────────────

export async function addDomainPermission(formData: FormData) {
  const rawDomain = String(formData.get('domain') ?? '');
  const permission = String(formData.get('permission') ?? 'ask') as Permission;

  const domain = normalizeDomain(rawDomain);

  if (!domain) return { error: 'Domain is required.' };
  if (!isValidDomain(domain)) {
    return { error: 'That does not look like a valid domain (e.g., example.com).' };
  }
  if (!['allow', 'ask', 'block'].includes(permission)) {
    return { error: 'Invalid permission.' };
  }

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated.' };

  const { error } = await supabase
    .from('domain_permissions')
    .upsert(
      {
        user_id: user.id,
        domain,
        permission,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,domain' }
    );

  if (error) return { error: error.message };

  revalidatePath('/websites');
  return { success: true };
}

// ─── Update ────────────────────────────────────────────────────────────────

export async function updateDomainPermission(id: string, permission: Permission) {
  if (!['allow', 'ask', 'block'].includes(permission)) {
    return { error: 'Invalid permission.' };
  }

  const supabase = createClient();
  const { error } = await supabase
    .from('domain_permissions')
    .update({ permission, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) return { error: error.message };

  revalidatePath('/websites');
  return { success: true };
}

// ─── Delete ────────────────────────────────────────────────────────────────

export async function deleteDomainPermission(id: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from('domain_permissions')
    .delete()
    .eq('id', id);

  if (error) return { error: error.message };

  revalidatePath('/websites');
  return { success: true };
}
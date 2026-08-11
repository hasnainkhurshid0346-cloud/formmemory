import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const [
    profilesResult,
    profileFieldsResult,
    aliasesResult,
    correctionsResult,
    sessionsResult,
    permissionsResult,
    preferencesResult,
    devicesResult,
  ] = await Promise.all([
    supabase.from('profiles').select('*').is('deleted_at', null),
    supabase.from('profile_fields').select('*').is('deleted_at', null),
    supabase.from('field_aliases').select('*'),
    supabase.from('field_corrections').select('*'),
    supabase.from('form_sessions').select('*'),
    supabase.from('domain_permissions').select('*'),
    supabase.from('user_preferences').select('*'),
    supabase.from('devices').select('*'),
  ]);

  const exportData = {
    formmemory_export: {
      version: '1.0',
      exported_at: new Date().toISOString(),
      user: {
        id: user.id,
        email: user.email,
        created_at: user.created_at,
      },
    },
    profiles: profilesResult.data ?? [],
    profile_fields: profileFieldsResult.data ?? [],
    field_aliases: aliasesResult.data ?? [],
    field_corrections: correctionsResult.data ?? [],
    form_sessions: sessionsResult.data ?? [],
    domain_permissions: permissionsResult.data ?? [],
    user_preferences: preferencesResult.data ?? [],
    devices: devicesResult.data ?? [],
  };

  const filename = `formmemory-export-${new Date().toISOString().split('T')[0]}.json`;

  return new NextResponse(JSON.stringify(exportData, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
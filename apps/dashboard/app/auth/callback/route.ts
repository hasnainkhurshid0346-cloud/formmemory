/**
 * Auth Callback Route
 *
 * Called by Supabase after the user clicks a link in an auth email:
 *   - Email verification link
 *   - Magic link
 *   - Password reset link
 *
 * URL format:
 *   /auth/callback?code=xxxxx&next=/dashboard
 *
 * We exchange the code for a session, set cookies, then redirect.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Success — redirect to the "next" page (default: dashboard)
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Something went wrong — send to an error page (or login for now)
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
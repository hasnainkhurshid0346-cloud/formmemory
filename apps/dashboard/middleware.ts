/**
 * Next.js Middleware — Auth Guard
 *
 * Runs on every request that matches the `matcher` at the bottom.
 * Enforces:
 *   - Unauthenticated users cannot access protected pages
 *   - Authenticated users are redirected away from auth pages
 *   - Refreshes Supabase session cookies as needed
 */

import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

const AUTH_PAGES = ['/login', '/register', '/verify-email'];
// Note: /reset-password removed — authenticated users need it
// to complete their password reset flow

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/profiles',
  '/forms',
  '/websites',
  '/privacy',
  '/security',
  '/devices',
  '/settings',
];

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const pathname = request.nextUrl.pathname;

  // Never redirect the auth callback route — it needs to run to set cookies
  if (pathname.startsWith('/auth/')) {
    return response;
  }

  const isAuthPage = AUTH_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`)
  );
  const isProtectedPage = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // Not signed in and trying to access a protected page → send to login
  if (!user && isProtectedPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  // Signed in and trying to visit auth pages → send to dashboard
  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)',
  ],
};
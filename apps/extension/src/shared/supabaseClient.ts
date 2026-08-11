/**
 * Supabase Client Singleton
 *
 * WHAT: A single, shared instance of the Supabase JavaScript client.
 *       Every extension component that talks to Supabase imports from here.
 *
 * WHY:  Creating multiple Supabase clients causes:
 *         - Duplicate auth session listeners
 *         - Wasted memory
 *         - Confusing state (which client "owns" the session?)
 *       A singleton avoids all three.
 *
 * HOW:  Environment variables are inlined at build time by Vite.
 *       We validate them at import time — if they're missing,
 *       the extension refuses to run rather than fail mysteriously later.
 *
 * SAFETY:
 *   - Only the anon (public) key is used here.
 *   - RLS policies (added in Stage 20) enforce per-user data isolation.
 *   - The service_role key must NEVER appear in this file or any
 *     other file that gets bundled into the extension.
 *
 * STORAGE:
 *   Supabase's auth client stores session tokens somewhere.
 *   In a browser, the default is localStorage. In a Chrome extension
 *   content script, localStorage per-domain works but is isolated per site,
 *   which is wrong for us. We use chrome.storage.local via a custom adapter
 *   so auth state persists across all extension contexts.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// ─── Environment Validation ──────────────────────────────────────────────────

const SUPABASE_URL = import.meta.env['VITE_SUPABASE_URL'];
const SUPABASE_ANON_KEY = import.meta.env['VITE_SUPABASE_ANON_KEY'];

if (!SUPABASE_URL || typeof SUPABASE_URL !== 'string') {
  throw new Error(
    '[FormMemory] VITE_SUPABASE_URL is not set. ' +
      'Check that apps/extension/.env.local exists and contains the variable.'
  );
}

if (!SUPABASE_ANON_KEY || typeof SUPABASE_ANON_KEY !== 'string') {
  throw new Error(
    '[FormMemory] VITE_SUPABASE_ANON_KEY is not set. ' +
      'Check that apps/extension/.env.local exists and contains the variable.'
  );
}

if (SUPABASE_URL.includes('your-project-id')) {
  throw new Error(
    '[FormMemory] VITE_SUPABASE_URL still contains a placeholder value. ' +
      'Replace it with your actual Supabase project URL from ' +
      'Supabase Dashboard → Settings → API.'
  );
}

// ─── chrome.storage Adapter for Supabase Auth ────────────────────────────────

/**
 * Supabase's auth client needs somewhere to persist session tokens
 * (access token, refresh token, expiry).
 *
 * By default it uses `window.localStorage`, but in a browser extension:
 *   - Content scripts have per-website localStorage (wrong scope)
 *   - Background service workers have no localStorage at all
 *
 * chrome.storage.local is the correct choice: it's shared across
 * all extension contexts and persists across service worker restarts.
 *
 * This adapter matches Supabase's expected async storage interface.
 */
const chromeStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    const result = await chrome.storage.local.get(key);
    return (result[key] as string | undefined) ?? null;
  },

  async setItem(key: string, value: string): Promise<void> {
    await chrome.storage.local.set({ [key]: value });
  },

  async removeItem(key: string): Promise<void> {
    await chrome.storage.local.remove(key);
  },
};

// ─── The Singleton Client ────────────────────────────────────────────────────

/**
 * The one and only Supabase client instance for the extension.
 * Import this — do not call `createClient` yourself anywhere else.
 */
export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: chromeStorageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false, // extensions don't have URL-based auth callbacks
  },
});

// ─── Connectivity Check Helper ───────────────────────────────────────────────

/**
 * Quick health check — verifies the extension can reach Supabase.
 * Used by the popup and background PING handler to show connectivity status.
 *
 * We call a lightweight endpoint (`auth.getSession()`) that doesn't
 * require any tables to exist yet. Perfect for Stage 18 where we
 * haven't built the schema.
 */
/**
 * Quick health check — verifies the extension can actually reach Supabase over the network.
 *
 * We hit the Supabase REST root endpoint with a timeout. This forces a real
 * network request (unlike auth.getSession() which reads from local storage).
 *
 * A 200, 401, or 404 all indicate the server is reachable — we only care about
 * network connectivity here, not authentication status.
 */
export async function checkSupabaseConnectivity(): Promise<{
  reachable: boolean;
  error?: string;
  latencyMs?: number;
}> {
  const startTime = performance.now();
  const TIMEOUT_MS = 3000;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    // Hit the Supabase REST root — reaches the actual server, requires network.
    // We don't care about the response body, only that we could connect.
    await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'HEAD',
      headers: {
        apikey: SUPABASE_ANON_KEY,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const latencyMs = performance.now() - startTime;

    // Any HTTP response (even 4xx) means the server is reachable.
    // We only fail on network errors (which throw).
    return { reachable: true, latencyMs };
  } catch (error) {
    // Network failures, timeouts, DNS errors all land here.
    const message =
      error instanceof Error
        ? error.name === 'AbortError'
          ? 'Request timed out (3s)'
          : error.message
        : 'Network unreachable';

    return { reachable: false, error: message };
  }
}
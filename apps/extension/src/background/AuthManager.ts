/**
 * AuthManager
 *
 * Manages Supabase authentication for the extension.
 * Provides sign-up, sign-in, sign-out, password reset, and status queries.
 * Broadcasts auth state changes to all extension contexts.
 *
 * Stage 27: Also triggers sync on sign-in and deletes encryption key on sign-out.
 */

import type { AuthUser as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '../shared/supabaseClient';
import { createLogger } from '../shared/logger';
import { syncManager } from '../sync/SyncManager';
import { cryptoManager } from '../sync/CryptoManager';
import type {
  AuthStatus,
  AuthStatusResponse,
  AuthSignUpResponse,
  AuthUser,
  ExtensionMessage,
} from '../shared/messages';

const log = createLogger('Background');

export class AuthManager {
  private currentStatus: AuthStatus = 'signed_out';
  private currentUser: AuthUser | null = null;

  constructor() {
    this.initialize();
  }

  // ─── Initialization ────────────────────────────────────────────────────

  private async initialize(): Promise<void> {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        log.warn('Failed to load initial session:', error.message);
      } else if (data.session?.user) {
        this.applyUserState(data.session.user);
        log.info(`Restored session for ${this.currentUser?.email}`);
      } else {
        log.info('No existing session — user is signed out');
      }
    } catch (error) {
      log.warn('Error initializing auth:', error);
    }

    supabase.auth.onAuthStateChange((event, session) => {
      log.info(`Auth event: ${event}`);
      if (session?.user) {
        this.applyUserState(session.user);
      } else {
        this.applySignedOutState();
      }
      void this.broadcastStateChange();
    });
  }

  // ─── State Management ──────────────────────────────────────────────────

  private applyUserState(user: SupabaseUser): void {
    this.currentUser = {
      id: user.id,
      email: user.email ?? '',
      emailConfirmed:
        user.email_confirmed_at !== null && user.email_confirmed_at !== undefined,
    };
    this.currentStatus = this.currentUser.emailConfirmed ? 'signed_in' : 'email_unverified';
  }

  private applySignedOutState(): void {
    this.currentUser = null;
    this.currentStatus = 'signed_out';
  }

  // ─── Public API ────────────────────────────────────────────────────────

  getStatus(): AuthStatusResponse {
    return {
      status: this.currentStatus,
      user: this.currentUser,
    };
  }

  async signUp(email: string, password: string): Promise<AuthSignUpResponse> {
    log.info(`Signing up: ${email}`);
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      log.warn('Sign up failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }

    const requiresEmailVerification = data.session === null;

    if (data.user) {
      this.applyUserState(data.user);
      void this.broadcastStateChange();
    }

    return {
      status: this.currentStatus,
      user: this.currentUser,
      requiresEmailVerification,
    };
  }

  async signIn(email: string, password: string): Promise<AuthStatusResponse> {
    log.info(`Signing in: ${email}`);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      log.warn('Sign in failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }

    if (data.session?.user) {
      this.applyUserState(data.session.user);
      void this.broadcastStateChange();

      // Stage 27: trigger initial sync in background
      void syncManager.runSync().catch((err) => {
        log.warn('Post-signin sync failed:', err);
      });
    }

    return this.getStatus();
  }

  async signOut(): Promise<void> {
    log.info('Signing out');
    const { error } = await supabase.auth.signOut();
    if (error) {
      log.warn('Sign out error:', error.message);
    }

    // Stage 27: delete local encryption key so a new sign-in starts clean
    try {
      await cryptoManager.deleteKey();
    } catch (err) {
      log.warn('Failed to delete encryption key on sign out:', err);
    }

    this.applySignedOutState();
    void this.broadcastStateChange();
  }

  async resetPassword(email: string): Promise<void> {
    log.info(`Password reset requested: ${email}`);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'http://localhost:3000/reset-password',
    });

    if (error) {
      log.warn('Password reset failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }
  }

  async resendVerification(email: string): Promise<void> {
    log.info(`Resend verification: ${email}`);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });

    if (error) {
      log.warn('Resend verification failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }
  }

  // ─── Broadcasting ──────────────────────────────────────────────────────

  private async broadcastStateChange(): Promise<void> {
    const message: ExtensionMessage = {
      type: 'AUTH_STATE_CHANGED',
      payload: {
        status: this.currentStatus,
        user: this.currentUser,
        timestamp: Date.now(),
      },
    };

    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id === undefined) continue;
        if (tab.url && /^(chrome|about|chrome-extension|edge):/.test(tab.url)) continue;

        chrome.tabs.sendMessage(tab.id, message).catch(() => {
          // Silently ignore
        });
      }

      chrome.runtime.sendMessage(message).catch(() => {
        // Silently ignore
      });
    } catch (error) {
      log.warn('Failed to broadcast auth state:', error);
    }
  }

  // ─── Error Message Cleanup ─────────────────────────────────────────────

  private humanizeError(message: string): string {
    const lower = message.toLowerCase();

    if (lower.includes('invalid login credentials')) {
      return 'Incorrect email or password.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Please verify your email before signing in. Check your inbox.';
    }
    if (lower.includes('user already registered')) {
      return 'An account with this email already exists. Try signing in instead.';
    }
    if (lower.includes('password should be at least')) {
      return 'Password must be at least 6 characters long.';
    }
    if (lower.includes('unable to validate email')) {
      return 'That does not look like a valid email address.';
    }
    if (lower.includes('rate limit')) {
      return 'Too many requests. Please wait a moment and try again.';
    }
    if (lower.includes('for security purposes')) {
      return 'Please wait a moment before trying again.';
    }

    return message.charAt(0).toUpperCase() + message.slice(1);
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────

export const authManager = new AuthManager();
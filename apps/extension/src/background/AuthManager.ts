/**
 * AuthManager
 *
 * Manages Supabase authentication for the extension.
 *
 * v2 (Fyllo): Uses OTP-based email verification instead of magic links.
 *
 * Sign up flow:
 *   1. signUp(email, password) — sends 6-digit OTP to email
 *   2. verifyOtp(email, token) — creates the account, user is signed in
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

  getStatus(): AuthStatusResponse {
    return {
      status: this.currentStatus,
      user: this.currentUser,
    };
  }

  /**
   * Sign up with email + password. Sends 6-digit OTP to the email.
   *
   * If the email is already registered, throws with a specific error
   * so the UI can prompt the user to sign in instead.
   */
  async signUp(email: string, password: string): Promise<AuthSignUpResponse> {
    log.info(`Signing up: ${email}`);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      log.warn('Sign up failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }

    // If Supabase returns a user AND identities is empty, the email is already registered.
    // This is Supabase's way of telling us without leaking existence.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error(
        'An account with this email already exists. Sign in to continue.'
      );
    }

    // Signup succeeded — OTP has been sent to email
    // Session is null until OTP is verified
    log.info(`OTP sent to ${email}`);

    return {
      status: 'email_unverified',
      user: null,
      requiresEmailVerification: true,
    };
  }

  /**
   * Verify the 6-digit OTP that was emailed to the user.
   * On success, the user is signed in.
   */
  async verifyOtp(email: string, token: string): Promise<AuthStatusResponse> {
    log.info(`Verifying OTP for: ${email}`);

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    });

    if (error) {
      log.warn('OTP verification failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }

    if (data.session?.user) {
      this.applyUserState(data.session.user);
      void this.broadcastStateChange();

      // Trigger sync now that user is signed in
      void syncManager.runSync().catch((err) => {
        log.warn('Post-verify sync failed:', err);
      });
    }

    return this.getStatus();
  }

  /**
   * Resend the OTP email.
   */
  async resendOtp(email: string): Promise<void> {
    log.info(`Resending OTP: ${email}`);

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
    });

    if (error) {
      log.warn('OTP resend failed:', error.message);
      throw new Error(this.humanizeError(error.message));
    }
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

  // Check if email exists first
  const { data: exists, error: checkError } = await supabase.rpc('check_email_exists', {
    email_to_check: email,
  });

  if (checkError) {
    log.warn('Email check failed:', checkError.message);
    // Continue anyway — better UX than blocking on a check failure
  } else if (exists === false) {
    throw new Error(
      'No account found with this email. Create an account first.'
    );
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://fyllo-lilac.vercel.app/reset-password',
  });

  if (error) {
    log.warn('Password reset failed:', error.message);
    throw new Error(this.humanizeError(error.message));
  }
}

  async resendVerification(email: string): Promise<void> {
    return this.resendOtp(email);
  }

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

        chrome.tabs.sendMessage(tab.id, message).catch(() => {});
      }

      chrome.runtime.sendMessage(message).catch(() => {});
    } catch (error) {
      log.warn('Failed to broadcast auth state:', error);
    }
  }

  private humanizeError(message: string): string {
    const lower = message.toLowerCase();

    if (lower.includes('invalid login credentials')) {
      return 'Incorrect email or password.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Please verify your email before signing in.';
    }
    if (lower.includes('user already registered') || lower.includes('already been registered')) {
      return 'An account with this email already exists. Sign in to continue.';
    }
    if (lower.includes('password should be at least')) {
      return 'Password must be at least 6 characters long.';
    }
    if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
      return 'That does not look like a valid email address.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests')) {
      return 'Too many requests. Please wait a few minutes and try again.';
    }
    if (lower.includes('for security purposes')) {
      return 'Please wait a moment before trying again.';
    }
    if (lower.includes('otp') && (lower.includes('invalid') || lower.includes('expired'))) {
      return 'That code is invalid or expired. Request a new one.';
    }
    if (lower.includes('token has expired')) {
      return 'The code expired. Request a new one.';
    }

    return message.charAt(0).toUpperCase() + message.slice(1);
  }
}

export const authManager = new AuthManager();
/**
 * AuthManager
 *
 * Manages Supabase authentication for the extension.
 *
 * v3 (Fyllo): Password-derived encryption keys + guaranteed post-signin sync.
 *
 * Sign up flow:
 *   1. signUp(email, password) — sends 6-digit OTP to email
 *   2. verifyOtp(email, token) — creates the account, user is signed in,
 *      crypto key is derived from password, initial sync runs
 *
 * Sign in flow:
 *   1. signIn(email, password) — creates session, derives crypto key,
 *      triggers full pull sync so user sees all their data immediately
 *
 * Sign out flow:
 *   - Clears in-memory key cache but keeps the persisted derived key
 *     on this device, so signing back in doesn't require re-derivation
 *     (better UX than nuking on every sign-out).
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

// Temporarily holds the password from signUp() until verifyOtp() runs,
// so we can derive the encryption key at the moment the account activates.
// Cleared as soon as OTP verification succeeds (or after 15 min timeout).
const PENDING_SIGNUP_TIMEOUT_MS = 15 * 60 * 1000;
interface PendingSignup {
  email: string;
  password: string;
  createdAt: number;
}

export class AuthManager {
  private currentStatus: AuthStatus = 'signed_out';
  private currentUser: AuthUser | null = null;
  private pendingSignup: PendingSignup | null = null;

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

        // If we have a persisted derived key on this device, try to
        // load it and trigger a sync. If not, the user will need to
        // sign in again (with password) to re-derive it.
        if (await cryptoManager.hasKey()) {
          log.info('Persisted encryption key found — triggering sync');
          void this.triggerPostAuthSync();
        } else {
          log.info('No encryption key on device — user must re-sign in to sync');
        }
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
   * Stashes the password (in memory only) until OTP verification.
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

    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error(
        'An account with this email already exists. Sign in to continue.'
      );
    }

    // Stash password so verifyOtp() can derive the encryption key
    this.pendingSignup = {
      email,
      password,
      createdAt: Date.now(),
    };

    log.info(`OTP sent to ${email}`);

    return {
      status: 'email_unverified',
      user: null,
      requiresEmailVerification: true,
    };
  }

  /**
   * Verify the 6-digit OTP that was emailed to the user.
   * On success:
   *   1. User is signed in
   *   2. Encryption key is derived from the pending password
   *   3. Initial sync runs to pull any existing data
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

      // Derive the encryption key from the pending password
      const pending = this.consumePendingSignup(email);
      if (pending) {
        try {
          await cryptoManager.initializeFromPassword(
            data.session.user.id,
            pending.password
          );
          log.info('Encryption key derived from signup password');
        } catch (err) {
          log.warn('Failed to derive encryption key on signup:', err);
        }
      } else {
        log.warn(
          'No pending password found on OTP verify — user may need to sign in ' +
          'again to enable sync/encryption'
        );
      }

      // Trigger initial sync — pulls any pre-existing data + pushes any
      // local data created before signup.
      void this.triggerPostAuthSync();
    }

    return this.getStatus();
  }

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

      // 🔑 Derive encryption key from password — this is what makes
      // multi-device sync + reinstall recovery work.
      try {
        await cryptoManager.initializeFromPassword(
          data.session.user.id,
          password
        );
        log.info('Encryption key derived from sign-in password');
      } catch (err) {
        log.warn('Failed to derive encryption key on sign in:', err);
      }

      // 📥 CRITICAL: Trigger sync so user sees their data immediately.
      // Without this, sign-in leaves the user staring at an empty extension
      // even though their data is safely in Supabase.
      void this.triggerPostAuthSync();
    }

    return this.getStatus();
  }

  async signOut(): Promise<void> {
    log.info('Signing out');
    const { error } = await supabase.auth.signOut();
    if (error) {
      log.warn('Sign out error:', error.message);
    }

    // 🚨 CHANGED: We NO LONGER delete the encryption key on sign out.
    // Instead we clear only the in-memory cache. The persisted key stays
    // on the device so the same user can sign back in and immediately
    // decrypt their data.
    //
    // The key is only lost when:
    //   - The user uninstalls the extension (Chrome nukes all storage)
    //   - The user manually invokes "delete all local data" (future feature)
    cryptoManager.clearCache();

    this.applySignedOutState();
    void this.broadcastStateChange();
  }

  async resetPassword(email: string): Promise<void> {
    log.info(`Password reset requested: ${email}`);

    const { data: exists, error: checkError } = await supabase.rpc('check_email_exists', {
      email_to_check: email,
    });

    if (checkError) {
      log.warn('Email check failed:', checkError.message);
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

    // ⚠️ NOTE: Password change will invalidate the derived encryption key.
    // Users who reset their password will lose access to previously
    // encrypted data unless we implement re-encryption on password change.
    // See the "Password Reset & Encryption" section in the code comments below.
  }

  async resendVerification(email: string): Promise<void> {
    return this.resendOtp(email);
  }

  // ─── Internal helpers ────────────────────────────────────────────────

  /**
   * Triggers a sync operation and enables sync if it was disabled.
   * Called after successful sign-in/verify so the user sees their data.
   */
  private async triggerPostAuthSync(): Promise<void> {
    try {
      // Auto-enable sync on sign-in — a signed-in user with sync off
      // is almost certainly a misconfiguration, not a deliberate choice.
      const enabled = await syncManager.isEnabled();
      if (!enabled) {
        log.info('Auto-enabling sync for signed-in user');
        await syncManager.setEnabled(true); // this also triggers a runSync internally
      } else {
        await syncManager.runSync();
      }
    } catch (err) {
      log.warn('Post-auth sync failed:', err);
    }
  }

  private consumePendingSignup(email: string): PendingSignup | null {
    if (!this.pendingSignup) return null;

    const age = Date.now() - this.pendingSignup.createdAt;
    if (age > PENDING_SIGNUP_TIMEOUT_MS) {
      this.pendingSignup = null;
      return null;
    }

    if (this.pendingSignup.email !== email) {
      return null;
    }

    const pending = this.pendingSignup;
    this.pendingSignup = null;
    return pending;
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
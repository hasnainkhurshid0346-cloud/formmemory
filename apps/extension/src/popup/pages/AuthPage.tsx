/**
 * AuthPage
 *
 * Sign-up and sign-in UI for the extension popup.
 *
 * Three modes:
 *   - signin  → email + password fields, "Sign In" button
 *   - signup  → email + password fields, "Create Account" button
 *   - forgot  → email field only, "Send Reset Link" button
 *
 * After successful signup, shows a "Check your email" screen.
 * After successful signin, closes itself (caller re-renders App to signed-in state).
 */

import React, { useState } from 'react';
import {
  Mail,
  Lock,
  ArrowLeft,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Shield,
} from 'lucide-react';

// ─── Props ────────────────────────────────────────────────────────────────────

interface AuthPageProps {
  onAuthenticated: () => void;
  onSkip?: () => void;
}

type Mode = 'signin' | 'signup' | 'forgot' | 'verify_email' | 'reset_sent';

// ─── Main Component ───────────────────────────────────────────────────────────

export function AuthPage({ onAuthenticated, onSkip }: AuthPageProps): React.ReactElement {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (mode === 'signin') {
        await signIn();
      } else if (mode === 'signup') {
        await signUp();
      } else if (mode === 'forgot') {
        await resetPassword();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function signIn(): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: 'AUTH_SIGN_IN',
      payload: { email, password },
    });

    const typed = response as { success: boolean; data?: { status: string }; error?: string };

    if (!typed.success) {
      throw new Error(typed.error ?? 'Sign in failed');
    }

    if (typed.data?.status === 'signed_in') {
      onAuthenticated();
    } else if (typed.data?.status === 'email_unverified') {
      setPendingEmail(email);
      setMode('verify_email');
    }
  }

  async function signUp(): Promise<void> {
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }

    const response = await chrome.runtime.sendMessage({
      type: 'AUTH_SIGN_UP',
      payload: { email, password },
    });

    const typed = response as {
      success: boolean;
      data?: { status: string; requiresEmailVerification: boolean };
      error?: string;
    };

    if (!typed.success) {
      throw new Error(typed.error ?? 'Sign up failed');
    }

    setPendingEmail(email);
    setMode('verify_email');
  }

  async function resetPassword(): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: 'AUTH_RESET_PASSWORD',
      payload: { email },
    });

    const typed = response as { success: boolean; error?: string };

    if (!typed.success) {
      throw new Error(typed.error ?? 'Reset failed');
    }

    setPendingEmail(email);
    setMode('reset_sent');
  }

  async function resendVerification(): Promise<void> {
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'AUTH_RESEND_VERIFICATION',
        payload: { email: pendingEmail },
      });
      const typed = response as { success: boolean; error?: string };
      if (!typed.success) {
        throw new Error(typed.error ?? 'Failed to resend');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend');
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Verify email screen ────────────────────────────────────────────────

  if (mode === 'verify_email') {
    return (
      <div className="fade-in" style={styles.container}>
        <div style={styles.centerContent}>
          <div style={styles.iconLarge}>
            <Mail size={28} strokeWidth={1.5} color="var(--brand-600)" />
          </div>
          <h1 style={styles.headline}>Check your email</h1>
          <p style={styles.subheadline}>
            We sent a verification link to <strong>{pendingEmail}</strong>.
            Click it to activate your account.
          </p>

          {error && <ErrorBanner message={error} />}

          <button
            style={styles.linkButton}
            onClick={resendVerification}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sending…' : 'Resend verification email'}
          </button>

          <div style={{ marginTop: 20 }}>
            <button
              style={styles.textButton}
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
            >
              Back to sign in
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Reset sent screen ──────────────────────────────────────────────────

  if (mode === 'reset_sent') {
    return (
      <div className="fade-in" style={styles.container}>
        <div style={styles.centerContent}>
          <div style={styles.iconLarge}>
            <CheckCircle2 size={28} strokeWidth={1.5} color="var(--success-500)" />
          </div>
          <h1 style={styles.headline}>Reset link sent</h1>
          <p style={styles.subheadline}>
            Check <strong>{pendingEmail}</strong> for a link to reset your password.
          </p>

          <button
            style={styles.textButton}
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  // ── Sign-in / Sign-up / Forgot ─────────────────────────────────────────

  const isSignIn = mode === 'signin';
  const isSignUp = mode === 'signup';
  const isForgot = mode === 'forgot';

  const headline = isSignIn ? 'Welcome back' : isSignUp ? 'Create your account' : 'Reset password';
  const subheadline = isSignIn
    ? 'Sign in to sync your data across devices'
    : isSignUp
      ? 'Free forever. Sync across devices when you enable it.'
      : "We'll send you a reset link";

  return (
    <div className="fade-in" style={styles.container}>
      <div style={styles.headerBar}>
        {onSkip && (
          <button style={styles.skipButton} onClick={onSkip}>
            Skip for now
          </button>
        )}
      </div>

      <div style={styles.centerContent}>
        <div style={styles.logoLarge}>
          <span style={styles.logoText}>FM</span>
        </div>

        <h1 style={styles.headline}>{headline}</h1>
        <p style={styles.subheadline}>{subheadline}</p>

        {error && <ErrorBanner message={error} />}

        <form onSubmit={(e) => void handleSubmit(e)} style={styles.form}>
          <div style={styles.inputGroup}>
            <div style={styles.inputWrapper}>
              <Mail size={14} strokeWidth={2} color="var(--text-tertiary)" style={styles.inputIcon} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                autoFocus
                autoComplete="email"
                style={styles.input}
              />
            </div>
          </div>

          {!isForgot && (
            <div style={styles.inputGroup}>
              <div style={styles.inputWrapper}>
                <Lock size={14} strokeWidth={2} color="var(--text-tertiary)" style={styles.inputIcon} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignUp ? 'At least 6 characters' : 'Your password'}
                  required
                  minLength={6}
                  autoComplete={isSignIn ? 'current-password' : 'new-password'}
                  style={styles.input}
                />
              </div>
            </div>
          )}

          <button type="submit" disabled={isSubmitting} style={styles.primaryButton}>
            {isSubmitting ? (
              <>
                <Loader2 size={14} strokeWidth={2.5} className="spin" />
                {isSignIn ? 'Signing in…' : isSignUp ? 'Creating account…' : 'Sending…'}
              </>
            ) : (
              <>
                <Sparkles size={14} strokeWidth={2.5} />
                {isSignIn ? 'Sign in' : isSignUp ? 'Create account' : 'Send reset link'}
              </>
            )}
          </button>
        </form>

        {isSignIn && (
          <button
            style={styles.textButton}
            onClick={() => {
              setMode('forgot');
              setError(null);
            }}
          >
            Forgot password?
          </button>
        )}

        <div style={styles.switchModeSection}>
          {isSignIn && (
            <>
              <span style={styles.switchModeText}>New to FormMemory?</span>
              <button
                style={styles.linkButton}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
              >
                Create an account
              </button>
            </>
          )}

          {isSignUp && (
            <>
              <span style={styles.switchModeText}>Already have an account?</span>
              <button
                style={styles.linkButton}
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
              >
                Sign in
              </button>
            </>
          )}

          {isForgot && (
            <button
              style={styles.textButton}
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
            >
              <ArrowLeft size={12} strokeWidth={2} />
              Back to sign in
            </button>
          )}
        </div>

        <div style={styles.privacyNote}>
          <Shield size={11} strokeWidth={2} color="var(--brand-500)" />
          <span>Your profile data stays on your device unless you enable sync.</span>
        </div>
      </div>
    </div>
  );
}

// ─── Error Banner ─────────────────────────────────────────────────────────────

function ErrorBanner({ message }: { message: string }): React.ReactElement {
  return (
    <div style={styles.errorBanner}>
      <AlertCircle size={13} strokeWidth={2} color="#B42318" />
      <span>{message}</span>
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  container: {
    width: '100%',
    minHeight: 520,
    display: 'flex',
    flexDirection: 'column' as const,
    backgroundColor: 'var(--bg-app)',
  },

  headerBar: {
    display: 'flex',
    justifyContent: 'flex-end',
    padding: '12px 14px',
  },

  skipButton: {
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: 'var(--radius-sm)',
  },

  centerContent: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    padding: '8px 24px 24px',
    textAlign: 'center' as const,
  },

  logoLarge: {
    width: 56,
    height: 56,
    borderRadius: 14,
    background: 'linear-gradient(135deg, var(--brand-500) 0%, var(--brand-700) 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    boxShadow: 'var(--shadow-brand)',
  },

  logoText: {
    fontSize: 20,
    fontWeight: 700,
    color: '#ffffff',
    letterSpacing: '-0.03em',
  },

  iconLarge: {
    width: 56,
    height: 56,
    borderRadius: '50%',
    background: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    marginTop: 40,
  },

  headline: {
    fontSize: 18,
    fontWeight: 700,
    color: 'var(--text-primary)',
    letterSpacing: '-0.02em',
    marginBottom: 6,
    lineHeight: 1.3,
  },

  subheadline: {
    fontSize: 12.5,
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    marginBottom: 20,
    maxWidth: 280,
  },

  form: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 10,
    marginTop: 4,
  },

  inputGroup: {
    display: 'flex',
    flexDirection: 'column' as const,
  },

  inputWrapper: {
    position: 'relative' as const,
    display: 'flex',
    alignItems: 'center',
  },

  inputIcon: {
    position: 'absolute' as const,
    left: 12,
    pointerEvents: 'none' as const,
    zIndex: 1,
  },

  input: {
    width: '100%',
    padding: '10px 12px 10px 34px',
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-md)',
    outline: 'none',
    letterSpacing: '-0.005em',
    transition: 'border-color var(--duration-fast) var(--ease-out)',
    fontFamily: 'inherit',
  },

  primaryButton: {
    width: '100%',
    padding: '10px 16px',
    borderRadius: 'var(--radius-md)',
    background: 'linear-gradient(180deg, var(--brand-500) 0%, var(--brand-600) 100%)',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '-0.005em',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    boxShadow: 'var(--shadow-brand)',
    border: 'none',
    marginTop: 4,
    cursor: 'pointer',
  },

  switchModeSection: {
    marginTop: 20,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 4,
  },

  switchModeText: {
    fontSize: 12,
    color: 'var(--text-tertiary)',
  },

  linkButton: {
    fontSize: 12.5,
    fontWeight: 600,
    color: 'var(--brand-600)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 8px',
    marginTop: 12,
  },

  textButton: {
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '6px 8px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },

  privacyNote: {
    marginTop: 20,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 6,
    padding: '10px 12px',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    fontSize: 11,
    color: 'var(--brand-700)',
    fontWeight: 500,
    lineHeight: 1.5,
    textAlign: 'left' as const,
    maxWidth: 300,
  },

  errorBanner: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: '10px 12px',
    marginBottom: 12,
    backgroundColor: '#FEF3F2',
    border: '1px solid #FECDCA',
    borderRadius: 'var(--radius-md)',
    fontSize: 12,
    color: '#B42318',
    fontWeight: 500,
    textAlign: 'left' as const,
    width: '100%',
    lineHeight: 1.5,
  },
} as const;
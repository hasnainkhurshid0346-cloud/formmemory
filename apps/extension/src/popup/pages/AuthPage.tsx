/**
 * AuthPage — v3 (persistent OTP state)
 *
 * Handles all auth flows: signin, signup with OTP, forgot password.
 *
 * KEY IMPROVEMENT (v3):
 *   OTP verification state is persisted to chrome.storage.local so that
 *   when the user opens their email (which closes the popup), reopening
 *   the popup returns them to the OTP screen with everything intact.
 *
 * State keys used:
 *   - 'fyllo_pending_otp_email' — email waiting for verification
 *   - 'fyllo_pending_otp_ts'    — timestamp so we can expire old states
 */

import React, { useState, useRef, useEffect } from 'react';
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

interface AuthPageProps {
  onAuthenticated: () => void;
  onSkip?: () => void;
}

type Mode = 'signin' | 'signup' | 'forgot' | 'otp_verify' | 'reset_sent';

const OTP_STATE_EMAIL_KEY = 'fyllo_pending_otp_email';
const OTP_STATE_TS_KEY = 'fyllo_pending_otp_ts';
const OTP_STATE_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function AuthPage({ onAuthenticated, onSkip }: AuthPageProps): React.ReactElement {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isRestoringState, setIsRestoringState] = useState(true);

  // ── Restore pending OTP state on mount ──
  useEffect(() => {
    void restorePendingOtp();
  }, []);

  async function restorePendingOtp(): Promise<void> {
    try {
      const stored = await chrome.storage.local.get([
        OTP_STATE_EMAIL_KEY,
        OTP_STATE_TS_KEY,
      ]);
      const email = stored[OTP_STATE_EMAIL_KEY] as string | undefined;
      const ts = stored[OTP_STATE_TS_KEY] as number | undefined;

      if (email && ts && Date.now() - ts < OTP_STATE_TTL_MS) {
        setPendingEmail(email);
        setMode('otp_verify');
        setInfo(`We sent a code to ${email}. Enter it below.`);
      } else if (email) {
        // Stale — clear it
        await clearPendingOtp();
      }
    } catch {
      // ignore
    } finally {
      setIsRestoringState(false);
    }
  }

  async function savePendingOtp(email: string): Promise<void> {
    try {
      await chrome.storage.local.set({
        [OTP_STATE_EMAIL_KEY]: email,
        [OTP_STATE_TS_KEY]: Date.now(),
      });
    } catch {
      // ignore
    }
  }

  async function clearPendingOtp(): Promise<void> {
    try {
      await chrome.storage.local.remove([OTP_STATE_EMAIL_KEY, OTP_STATE_TS_KEY]);
    } catch {
      // ignore
    }
  }

  // Cooldown countdown for resend button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setIsSubmitting(true);

    try {
      if (mode === 'signin') {
        await signIn();
      } else if (mode === 'signup') {
        await signUp();
      } else if (mode === 'forgot') {
        await resetPassword();
      } else if (mode === 'otp_verify') {
        await verifyOtp();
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
      await clearPendingOtp();
      onAuthenticated();
    } else if (typed.data?.status === 'email_unverified') {
      setPendingEmail(email);
      await savePendingOtp(email);
      setMode('otp_verify');
      setInfo('Your email is not verified. Enter the code we just sent you.');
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
      if ((typed.error ?? '').toLowerCase().includes('already exists')) {
        throw new Error('An account with this email already exists. Sign in to continue.');
      }
      throw new Error(typed.error ?? 'Sign up failed');
    }

    setPendingEmail(email);
    await savePendingOtp(email);
    setMode('otp_verify');
    setResendCooldown(60);
    setInfo(`Code sent to ${email}. Check your inbox.`);
  }

  async function verifyOtp(): Promise<void> {
    if (otpCode.length !== 6) {
      throw new Error('Enter the 6-digit code from your email.');
    }

    const response = await chrome.runtime.sendMessage({
      type: 'AUTH_VERIFY_OTP',
      payload: { email: pendingEmail, token: otpCode },
    });

    const typed = response as {
      success: boolean;
      data?: { status: string };
      error?: string;
    };

    if (!typed.success) {
      throw new Error(typed.error ?? 'Verification failed');
    }

    if (typed.data?.status === 'signed_in') {
      await clearPendingOtp();
      onAuthenticated();
    }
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

  async function handleResendOtp(): Promise<void> {
    if (resendCooldown > 0) return;
    setError(null);
    setInfo(null);
    setIsSubmitting(true);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'AUTH_RESEND_OTP',
        payload: { email: pendingEmail },
      });
      const typed = response as { success: boolean; error?: string };
      if (!typed.success) {
        throw new Error(typed.error ?? 'Failed to resend');
      }
      setInfo('New code sent to your inbox.');
      setResendCooldown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function switchToSignIn(): Promise<void> {
    await clearPendingOtp();
    setMode('signin');
    setError(null);
    setInfo(null);
    setOtpCode('');
    setPendingEmail('');
  }

  function switchToSignUp(): void {
    setMode('signup');
    setError(null);
    setInfo(null);
  }

  async function cancelPendingOtp(): Promise<void> {
    await clearPendingOtp();
    setMode('signin');
    setError(null);
    setInfo(null);
    setOtpCode('');
    setPendingEmail('');
  }

  // ────── Loading state while restoring ──────
  if (isRestoringState) {
    return (
      <div style={styles.container}>
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-tertiary)',
          fontSize: 12,
        }}>
          Loading…
        </div>
      </div>
    );
  }

  // ────── OTP Verification Screen ──────
  if (mode === 'otp_verify') {
    return (
      <div className="fade-in" style={styles.container}>
        <div style={styles.centerContent}>
          <div style={styles.iconLarge}>
            <Mail size={28} strokeWidth={1.5} color="var(--brand-600)" />
          </div>
          <h1 style={styles.headline}>Enter the 6-digit code</h1>
          <p style={styles.subheadline}>
            We sent a code to <strong>{pendingEmail}</strong>. It expires in 10 minutes.
          </p>

          {error && <ErrorBanner message={error} />}
          {info && <InfoBanner message={info} />}

          <form onSubmit={(e) => void handleSubmit(e)} style={styles.form}>
            <OtpInput value={otpCode} onChange={setOtpCode} disabled={isSubmitting} />

            <button
              type="submit"
              disabled={isSubmitting || otpCode.length !== 6}
              style={{
                ...styles.primaryButton,
                opacity: otpCode.length === 6 && !isSubmitting ? 1 : 0.5,
                cursor: otpCode.length === 6 && !isSubmitting ? 'pointer' : 'not-allowed',
              }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} strokeWidth={2.5} className="spin" />
                  Verifying…
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} strokeWidth={2.5} />
                  Verify email
                </>
              )}
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: 'center' }}>
            <span style={styles.switchModeText}>Didn't get a code? </span>
            <button
              type="button"
              onClick={() => void handleResendOtp()}
              disabled={resendCooldown > 0 || isSubmitting}
              style={{
                ...styles.linkButton,
                marginTop: 0,
                opacity: resendCooldown > 0 ? 0.5 : 1,
                cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
              }}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          </div>

          <button style={styles.textButton} onClick={() => void cancelPendingOtp()}>
            <ArrowLeft size={12} strokeWidth={2} />
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  // ────── Reset Sent Screen ──────
  if (mode === 'reset_sent') {
    return (
      <div className="fade-in" style={styles.container}>
        <div style={styles.centerContent}>
          <div style={styles.iconLarge}>
            <CheckCircle2 size={28} strokeWidth={1.5} color="var(--success-500)" />
          </div>
          <h1 style={styles.headline}>Check your inbox</h1>
          <p style={styles.subheadline}>
            We sent a password reset link to <strong>{pendingEmail}</strong>.
            Click the link to set a new password.
          </p>

          <button style={styles.textButton} onClick={() => void switchToSignIn()}>
            <ArrowLeft size={12} strokeWidth={2} />
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  // ────── Sign In / Sign Up / Forgot ──────
  const isSignIn = mode === 'signin';
  const isSignUp = mode === 'signup';
  const isForgot = mode === 'forgot';

  const headline = isSignIn ? 'Welcome back' : isSignUp ? 'Create your account' : 'Reset password';
  const subheadline = isSignIn
    ? 'Sign in to sync your data across devices'
    : isSignUp
      ? 'Free forever. Verify your email to get started.'
      : "We'll email you a link to reset it";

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
        <div style={styles.logoLargeWrapper}>
          <img
            src={chrome.runtime.getURL('logo.png')}
            alt="Fyllo"
            style={{ width: 56, height: 56, objectFit: 'contain', display: 'block' }}
          />
        </div>

        <h1 style={styles.headline}>{headline}</h1>
        <p style={styles.subheadline}>{subheadline}</p>

        {error && (
          <ErrorBanner
            message={error}
            actionLabel={error.includes('already exists') ? 'Sign in instead' : undefined}
            onAction={error.includes('already exists') ? () => void switchToSignIn() : undefined}
          />
        )}
        {info && <InfoBanner message={info} />}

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
                {isSignIn ? 'Signing in…' : isSignUp ? 'Sending code…' : 'Sending…'}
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
              setInfo(null);
            }}
          >
            Forgot password?
          </button>
        )}

        <div style={styles.switchModeSection}>
          {isSignIn && (
            <>
              <span style={styles.switchModeText}>New to Fyllo?</span>
              <button style={styles.linkButton} onClick={switchToSignUp}>
                Create an account
              </button>
            </>
          )}

          {isSignUp && (
            <>
              <span style={styles.switchModeText}>Already have an account?</span>
              <button style={styles.linkButton} onClick={() => void switchToSignIn()}>
                Sign in
              </button>
            </>
          )}

          {isForgot && (
            <button style={styles.textButton} onClick={() => void switchToSignIn()}>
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

// ─── OTP Input Component ─────────────────────────────────────────────────────

function OtpInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}): React.ReactElement {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  function handleChange(index: number, char: string): void {
    const digit = char.replace(/\D/g, '').slice(-1);
    const newValue = value.split('');
    newValue[index] = digit;
    const joined = newValue.join('').slice(0, 6);
    onChange(joined);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Backspace' && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>): void {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      onChange(pasted);
      const lastIndex = Math.min(pasted.length - 1, 5);
      inputRefs.current[lastIndex]?.focus();
    }
  }

  return (
    <div style={styles.otpContainer}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <input
          key={i}
          ref={(el) => {
            inputRefs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={value[i] ?? ''}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          disabled={disabled}
          style={{
            ...styles.otpInput,
            borderColor: value[i] ? 'var(--brand-500)' : 'var(--border-default)',
          }}
        />
      ))}
    </div>
  );
}

// ─── Banners ────────────────────────────────────────────────────────────────

function ErrorBanner({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}): React.ReactElement {
  return (
    <div style={styles.errorBanner}>
      <AlertCircle size={13} strokeWidth={2} color="#B42318" style={{ flexShrink: 0, marginTop: 1 }} />
      <span style={{ flex: 1 }}>{message}</span>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: '#B42318',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            textDecoration: 'underline',
            padding: 0,
            flexShrink: 0,
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

function InfoBanner({ message }: { message: string }): React.ReactElement {
  return (
    <div style={styles.infoBanner}>
      <CheckCircle2 size={13} strokeWidth={2} color="var(--brand-600)" />
      <span>{message}</span>
    </div>
  );
}

// ─── Styles ─────────────────────────────────────────────────────────────────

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
  logoLargeWrapper: {
    width: 56,
    height: 56,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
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
    maxWidth: 300,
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
    fontFamily: 'inherit',
  },
  otpContainer: {
    display: 'flex',
    justifyContent: 'center',
    gap: 8,
    margin: '8px 0 4px',
  },
  otpInput: {
    width: 40,
    height: 48,
    fontSize: 20,
    fontWeight: 700,
    textAlign: 'center' as const,
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-surface)',
    border: '1.5px solid var(--border-default)',
    borderRadius: 'var(--radius-md)',
    outline: 'none',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    letterSpacing: '0',
    transition: 'border-color 0.15s',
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
  infoBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    marginBottom: 12,
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    fontSize: 12,
    color: 'var(--brand-700)',
    fontWeight: 500,
    textAlign: 'left' as const,
    width: '100%',
    lineHeight: 1.5,
  },
} as const;
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Mail, Lock, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type Mode = 'request' | 'set_new_password';

export function ResetPasswordForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('request');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [showCreateAccountLink, setShowCreateAccountLink] = useState(false);

  // Detect if user came from a reset link (they'll have a session or tokens in URL)
  useEffect(() => {
    async function checkSession() {
      const supabase = createClient();

      // Check if the URL has a hash fragment with tokens (Supabase's password reset format)
      if (typeof window !== 'undefined' && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const type = hashParams.get('type');

        if (accessToken && refreshToken && type === 'recovery') {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (!sessionError) {
            window.history.replaceState(null, '', window.location.pathname);
            setMode('set_new_password');
            setIsCheckingSession(false);
            return;
          }
        }
      }

      // Fallback: check for existing session (user might have clicked reset while signed in)
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        setMode('set_new_password');
      }

      setIsCheckingSession(false);
    }

    void checkSession();
  }, []);

  async function handleRequestReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setShowCreateAccountLink(false);
    setIsSubmitting(true);

    const supabase = createClient();

    // Check if email exists first
    const { data: exists, error: checkError } = await supabase.rpc('check_email_exists', {
      email_to_check: email,
    });

    if (!checkError && exists === false) {
      setError('No account found with this email.');
      setShowCreateAccountLink(true);
      setIsSubmitting(false);
      return;
    }

    // Email exists (or check failed — proceed anyway for security)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    if (resetError) {
      setError(resetError.message);
      setIsSubmitting(false);
      return;
    }

    setLinkSent(true);
    setIsSubmitting(false);
  }

  async function handleSetNewPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      setIsSubmitting(false);
      return;
    }

    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      setError(updateError.message);
      setIsSubmitting(false);
      return;
    }

    setPasswordUpdated(true);
    setIsSubmitting(false);

    setTimeout(() => {
      router.push('/dashboard');
      router.refresh();
    }, 2000);
  }

  // ── Loading state while checking session ──
  if (isCheckingSession) {
    return (
      <div className="text-center py-8">
        <Loader2 size={20} className="animate-spin mx-auto text-brand-500" />
      </div>
    );
  }

  // ── Password updated success screen ──
  if (passwordUpdated) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-success-50 border border-success-500 flex items-center justify-center mb-4">
          <CheckCircle2 size={24} className="text-success-500" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
          Password updated
        </h1>
        <p className="text-sm text-neutral-500 mt-2">
          Redirecting you to your dashboard…
        </p>
      </div>
    );
  }

  // ── Link sent success screen ──
  if (linkSent) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 border border-brand-100 flex items-center justify-center mb-4">
          <Mail size={24} className="text-brand-600" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
          Reset link sent
        </h1>
        <p className="text-sm text-neutral-500 mt-2">
          Check <strong className="text-neutral-800">{email}</strong> for a link to reset your password.
        </p>
        <Link
          href="/login"
          className="inline-block mt-6 text-sm text-brand-600 hover:text-brand-700 font-semibold"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  // ── Set new password form (after clicking email link) ──
  if (mode === 'set_new_password') {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
            Set a new password
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Choose a strong password you haven't used before.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 mb-4 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSetNewPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              New password
            </label>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                autoFocus
                autoComplete="new-password"
                minLength={6}
                placeholder="At least 6 characters"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Updating…
              </>
            ) : (
              'Update password'
            )}
          </button>
        </form>
      </div>
    );
  }

  // ── Request reset link form ──
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
          Reset your password
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          We'll email you a link to reset it.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 mb-4 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
          <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
          <div className="flex-1">
            <div>{error}</div>
            {showCreateAccountLink && (
              <Link
                href="/register"
                className="inline-block mt-1 text-xs font-semibold text-error-700 underline"
              >
                Create an account
              </Link>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleRequestReset} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
            Email
          </label>
          <div className="relative">
            <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
                setShowCreateAccountLink(false);
              }}
              required
              autoFocus
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full pl-9 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Sending…
            </>
          ) : (
            'Send reset link'
          )}
        </button>
      </form>

      <div className="mt-6 text-sm text-center">
        <Link
          href="/login"
          className="text-brand-600 hover:text-brand-700 font-semibold"
        >
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
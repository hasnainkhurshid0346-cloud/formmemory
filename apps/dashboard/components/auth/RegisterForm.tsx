'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, Lock, Loader2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function RegisterForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      setIsSubmitting(false);
      return;
    }

    const supabase = createClient();
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });

    if (signUpError) {
      setError(humanizeAuthError(signUpError.message));
      setIsSubmitting(false);
      return;
    }

    setSuccess(true);
    setIsSubmitting(false);
  }

  if (success) {
    return (
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 border border-brand-100 flex items-center justify-center mb-4">
          <Mail size={24} className="text-brand-600" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
          Check your email
        </h1>
        <p className="text-sm text-neutral-500 mt-2">
          We sent a verification link to <strong className="text-neutral-800">{email}</strong>.
          Click it to activate your account.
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

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
          Create your account
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Free forever. Sync across devices when you enable it.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 mb-4 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
          <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
            Email
          </label>
          <div className="relative">
            <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
              placeholder="you@example.com"
              className="w-full pl-9 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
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
          className="w-full flex items-center justify-center gap-2 py-2.5 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Creating account…
            </>
          ) : (
            'Create account'
          )}
        </button>
      </form>

      <div className="mt-6 text-sm text-neutral-500 text-center">
        Already have an account?{' '}
        <Link
          href="/login"
          className="text-brand-600 hover:text-brand-700 font-semibold"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}

function humanizeAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('already registered')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  return message;
}
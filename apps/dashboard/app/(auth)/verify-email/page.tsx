import Link from 'next/link';
import { Mail } from 'lucide-react';

export const metadata = {
  title: 'Verify email — FormMemory',
};

export default function VerifyEmailPage() {
  return (
    <div className="text-center">
      <div className="w-14 h-14 mx-auto rounded-full bg-brand-50 border border-brand-100 flex items-center justify-center mb-4">
        <Mail size={24} className="text-brand-600" strokeWidth={1.5} />
      </div>
      <h1 className="text-xl font-bold text-neutral-900 tracking-tight">
        Check your email
      </h1>
      <p className="text-sm text-neutral-500 mt-2 max-w-sm mx-auto">
        Click the link in the verification email we sent you to activate your account.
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
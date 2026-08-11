'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X, Loader2, AlertCircle } from 'lucide-react';
import { createProfile } from '@/app/(dashboard)/profiles/actions';

export function CreateProfileDialog() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const result = await createProfile(formData);

    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setIsOpen(false);
    if (result.id) {
      router.push(`/profiles/${result.id}`);
    }
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand hover:shadow-lg transition-shadow"
      >
        <Plus size={14} strokeWidth={2.5} />
        New Profile
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4"
          onClick={() => !isSubmitting && setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-lg border border-neutral-150 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-150">
              <h2 className="text-base font-semibold text-neutral-900">
                Create a new profile
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="text-neutral-400 hover:text-neutral-600 p-1"
                disabled={isSubmitting}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              {error && (
                <div className="flex items-start gap-2 p-3 mb-4 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
                  <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  Profile name
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  autoFocus
                  placeholder="Work, University, Travel…"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <div className="mb-6">
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  Description <span className="text-neutral-400 font-normal">(optional)</span>
                </label>
                <input
                  name="description"
                  type="text"
                  placeholder="What is this profile for?"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg transition-colors"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Creating…
                    </>
                  ) : (
                    'Create profile'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
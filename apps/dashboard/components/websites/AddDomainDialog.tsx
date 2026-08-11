'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X, Loader2, AlertCircle } from 'lucide-react';
import { addDomainPermission } from '@/app/(dashboard)/websites/actions';

type Permission = 'allow' | 'ask' | 'block';

export function AddDomainDialog() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [permission, setPermission] = useState<Permission>('ask');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    formData.set('permission', permission);

    const result = await addDomainPermission(formData);
    setIsSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    setIsOpen(false);
    setPermission('ask');
    router.refresh();
  }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand hover:shadow-lg transition-shadow"
      >
        <Plus size={14} strokeWidth={2.5} />
        Add domain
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
                Add a website rule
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

              <div className="mb-5">
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  Domain
                </label>
                <input
                  name="domain"
                  type="text"
                  required
                  autoFocus
                  placeholder="example.com"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-mono"
                />
                <p className="text-[11px] text-neutral-400 mt-1.5">
                  Enter the root domain. Applies to all subdomains automatically.
                </p>
              </div>

              <div className="mb-6">
                <label className="block text-xs font-semibold text-neutral-600 mb-2">
                  Permission
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <PermissionOption
                    value="allow"
                    label="Allow"
                    description="Fill freely"
                    selected={permission === 'allow'}
                    onClick={() => setPermission('allow')}
                    accent="success"
                  />
                  <PermissionOption
                    value="ask"
                    label="Ask"
                    description="Confirm each fill"
                    selected={permission === 'ask'}
                    onClick={() => setPermission('ask')}
                    accent="neutral"
                  />
                  <PermissionOption
                    value="block"
                    label="Block"
                    description="Never fill"
                    selected={permission === 'block'}
                    onClick={() => setPermission('block')}
                    accent="error"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg"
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
                      <Loader2 size={13} className="animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Add rule'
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

function PermissionOption({
  value,
  label,
  description,
  selected,
  onClick,
  accent,
}: {
  value: string;
  label: string;
  description: string;
  selected: boolean;
  onClick: () => void;
  accent: 'success' | 'neutral' | 'error';
}) {
  const accentStyles = {
    success: 'border-success-500 bg-success-50 text-success-700',
    neutral: 'border-brand-500 bg-brand-50 text-brand-700',
    error: 'border-error-500 bg-error-50 text-error-700',
  }[accent];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left px-3 py-2.5 rounded-lg border-2 transition-all ${
        selected
          ? accentStyles
          : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
      }`}
    >
      <div className="text-sm font-semibold">{label}</div>
      <div className="text-[11px] mt-0.5 opacity-75">{description}</div>
    </button>
  );
}
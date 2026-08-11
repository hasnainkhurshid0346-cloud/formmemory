'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Loader2, AlertCircle, AlertTriangle, X } from 'lucide-react';
import {
  deleteAllProfileFields,
  deleteAllLearnedData,
  deleteAllFormSessions,
  deleteAllDomainPermissions,
  deleteAccount,
} from './actions';

interface Props {
  counts: {
    profiles: number;
    fields: number;
    aliases: number;
    corrections: number;
    sessions: number;
    permissions: number;
    devices: number;
  };
  userEmail: string;
}

export function PrivacyClient({ counts, userEmail }: Props) {
  return (
    <>
      {/* Selective deletion */}
      <section className="mb-10">
        <h2 className="text-sm font-semibold text-neutral-800 uppercase tracking-wider mb-4">
          Delete Data
        </h2>
        <div className="bg-white border border-neutral-150 rounded-xl divide-y divide-neutral-100">
          <DeleteRow
            title="All profile fields"
            description="Delete every stored field value across all your profiles. Profiles themselves are kept."
            count={counts.fields}
            handler={deleteAllProfileFields}
            confirmText="Delete all profile field values? This cannot be undone."
          />
          <DeleteRow
            title="All learned data"
            description="Clear all learned aliases and user corrections. FormMemory will start fresh."
            count={counts.aliases + counts.corrections}
            handler={deleteAllLearnedData}
            confirmText="Delete all learned aliases and corrections?"
          />
          <DeleteRow
            title="All form recovery sessions"
            description="Delete every stored form snapshot. Unfinished forms will not be restorable."
            count={counts.sessions}
            handler={deleteAllFormSessions}
            confirmText="Delete all form recovery sessions?"
          />
          <DeleteRow
            title="All website rules"
            description="Remove every custom domain permission (allow/ask/block)."
            count={counts.permissions}
            handler={deleteAllDomainPermissions}
            confirmText="Delete all custom website rules?"
          />
        </div>
      </section>

      {/* Danger zone */}
      <section>
        <h2 className="text-sm font-semibold text-error-700 uppercase tracking-wider mb-4 flex items-center gap-2">
          <AlertTriangle size={14} strokeWidth={2.5} />
          Danger Zone
        </h2>
        <DeleteAccountBlock userEmail={userEmail} />
      </section>
    </>
  );
}

// ─── Delete Row ─────────────────────────────────────────────────────────────

function DeleteRow({
  title,
  description,
  count,
  handler,
  confirmText,
}: {
  title: string;
  description: string;
  count: number;
  handler: () => Promise<{ error?: string; success?: boolean }>;
  confirmText: string;
}) {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    if (count === 0) return;
    if (!confirm(confirmText)) return;

    setError(null);
    setIsDeleting(true);

    const result = await handler();
    setIsDeleting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-neutral-900 mb-1">{title}</h3>
          <p className="text-xs text-neutral-500 leading-relaxed">{description}</p>
          <div className="text-[11px] text-neutral-400 mt-2 font-medium">
            {count} {count === 1 ? 'record' : 'records'}
          </div>
          {error && (
            <div className="flex items-start gap-2 mt-3 p-2 bg-error-50 border border-error-200 rounded text-xs text-error-700">
              <AlertCircle size={12} className="mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <button
          onClick={handleClick}
          disabled={isDeleting || count === 0}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-error-700 hover:bg-error-50 border border-error-200 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent flex-shrink-0"
        >
          {isDeleting ? (
            <>
              <Loader2 size={12} className="animate-spin" />
              Deleting…
            </>
          ) : (
            <>
              <Trash2 size={12} />
              Delete
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ─── Delete Account Block ───────────────────────────────────────────────────

function DeleteAccountBlock({ userEmail }: { userEmail: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (confirmEmail.trim().toLowerCase() !== userEmail.toLowerCase()) {
      setError('Email confirmation does not match.');
      return;
    }

    setError(null);
    setIsDeleting(true);

    const result = await deleteAccount(confirmEmail);

    if (result?.error) {
      setError(result.error);
      setIsDeleting(false);
    }
    // On success, server redirects
  }

  return (
    <>
      <div className="bg-error-50 border border-error-200 rounded-xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-error-700 mb-1">
              Delete your account
            </h3>
            <p className="text-xs text-error-700/80 leading-relaxed max-w-lg">
              Permanently delete your account and all associated data. This action
              cannot be undone.
            </p>
          </div>
          <button
            onClick={() => setIsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-error-500 text-white text-sm font-semibold rounded-lg hover:bg-error-700 transition-colors flex-shrink-0"
          >
            <AlertTriangle size={12} />
            Delete account
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-4"
          onClick={() => !isDeleting && setIsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-lg border border-neutral-150 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-150">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-error-500" />
                <h2 className="text-base font-semibold text-neutral-900">
                  Delete account
                </h2>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                disabled={isDeleting}
                className="text-neutral-400 hover:text-neutral-600 p-1"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6">
              <div className="mb-5 bg-error-50 border border-error-200 rounded-lg p-4">
                <div className="text-sm font-semibold text-error-700 mb-2">
                  This will permanently:
                </div>
                <ul className="text-xs text-error-700/80 space-y-1 leading-relaxed">
                  <li>• Delete all your profiles and field values</li>
                  <li>• Delete all learned aliases and corrections</li>
                  <li>• Delete all form sessions and website rules</li>
                  <li>• Delete all devices</li>
                  <li>• Sign you out from all devices</li>
                </ul>
              </div>

              <p className="text-xs text-neutral-500 mb-3">
                To confirm, type your email address:{' '}
                <span className="font-mono text-neutral-900 font-semibold">
                  {userEmail}
                </span>
              </p>

              <input
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder="Type your email to confirm"
                className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-error-500 focus:ring-2 focus:ring-error-200 font-mono"
                autoFocus
              />

              {error && (
                <div className="mt-3 p-2 bg-error-50 border border-error-200 rounded text-xs text-error-700">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 mt-6">
                <button
                  onClick={() => setIsOpen(false)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={isDeleting || !confirmEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-error-500 text-white text-sm font-semibold rounded-lg hover:bg-error-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      Deleting…
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={12} />
                      Permanently delete
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
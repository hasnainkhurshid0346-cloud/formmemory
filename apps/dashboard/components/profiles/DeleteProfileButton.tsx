'use client';

import { useState } from 'react';
import { Trash2, Loader2 } from 'lucide-react';
import { deleteProfile } from '@/app/(dashboard)/profiles/actions';

interface Props {
  profileId: string;
  profileName: string;
}

export function DeleteProfileButton({ profileId, profileName }: Props) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleDelete() {
    setIsDeleting(true);
    const result = await deleteProfile(profileId);
    if (result?.error) {
      alert(result.error);
      setIsDeleting(false);
      setShowConfirm(false);
    }
    // On success, redirect happens server-side
  }

  return (
    <>
      <button
        onClick={() => setShowConfirm(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-error-700 hover:bg-error-50 border border-error-200 rounded-lg transition-colors"
      >
        <Trash2 size={13} />
        Delete
      </button>

      {showConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4"
          onClick={() => !isDeleting && setShowConfirm(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-lg border border-neutral-150 max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-neutral-900 mb-2">
              Delete "{profileName}"?
            </h2>
            <p className="text-sm text-neutral-500 mb-6">
              All fields in this profile will be deleted. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowConfirm(false)}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-error-500 text-white text-sm font-semibold rounded-lg hover:bg-error-700 disabled:opacity-50"
              >
                {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                Delete profile
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { AddFieldDialog } from './AddFieldDialog';

export function AddFieldButton({ profileId }: { profileId: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand hover:shadow-lg transition-shadow"
      >
        <Plus size={14} strokeWidth={2.5} />
        Add field
      </button>

      {isOpen && (
        <AddFieldDialog
          profileId={profileId}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
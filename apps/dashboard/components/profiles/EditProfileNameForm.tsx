'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Check, X, Loader2 } from 'lucide-react';
import { renameProfile } from '@/app/(dashboard)/profiles/actions';

interface Props {
  profileId: string;
  initialName: string;
  initialDescription: string | null;
  isDefault: boolean;
}

export function EditProfileNameForm({
  profileId,
  initialName,
  initialDescription,
  isDefault,
}: Props) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription ?? '');
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setIsSaving(true);
    const result = await renameProfile(profileId, name, description || null);
    setIsSaving(false);

    if (result.error) {
      alert(result.error);
      return;
    }

    setIsEditing(false);
    router.refresh();
  }

  if (isEditing) {
    return (
      <div className="space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full text-2xl font-bold text-neutral-900 tracking-tight bg-transparent border-b border-brand-300 focus:outline-none focus:border-brand-500 pb-1"
          autoFocus
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          className="w-full text-sm text-neutral-600 bg-transparent border-b border-neutral-200 focus:outline-none focus:border-brand-500 pb-1"
        />
        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-brand-600 text-white text-xs font-semibold rounded-md hover:bg-brand-700 disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
            Save
          </button>
          <button
            onClick={() => {
              setIsEditing(false);
              setName(initialName);
              setDescription(initialDescription ?? '');
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
          >
            <X size={12} />
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-baseline gap-3 group">
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
          {initialName}
        </h1>
        {isDefault && (
          <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 border border-brand-100 rounded px-1.5 py-0.5 uppercase tracking-wider">
            Default
          </span>
        )}
        <button
          onClick={() => setIsEditing(true)}
          className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-neutral-700 transition-opacity"
        >
          <Pencil size={13} />
        </button>
      </div>
      {initialDescription && (
        <p className="text-sm text-neutral-500 mt-1">{initialDescription}</p>
      )}
    </div>
  );
}
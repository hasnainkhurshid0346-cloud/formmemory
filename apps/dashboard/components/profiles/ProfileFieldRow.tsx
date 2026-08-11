'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Star, Loader2, Check, X } from 'lucide-react';
import { updateField, deleteField } from '@/app/(dashboard)/profiles/[id]/actions';

interface Props {
  profileId: string;
  fieldLabel: string;
  field: {
    id: string;
    canonical_field: string;
    label: string | null;
    encrypted_value: string;
    is_preferred: boolean;
  };
}

export function ProfileFieldRow({ profileId, fieldLabel, field }: Props) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(field.encrypted_value);
  const [label, setLabel] = useState(field.label ?? '');
  const [isPreferred, setIsPreferred] = useState(field.is_preferred);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleSave() {
    setIsSaving(true);
    const result = await updateField(
      field.id,
      profileId,
      value,
      label || null,
      isPreferred,
      field.canonical_field
    );
    setIsSaving(false);

    if (result.error) {
      alert(result.error);
      return;
    }

    setIsEditing(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm('Delete this field?')) return;
    setIsDeleting(true);
    const result = await deleteField(field.id, profileId);
    if (result.error) {
      alert(result.error);
      setIsDeleting(false);
      return;
    }
    router.refresh();
  }

  if (isEditing) {
    return (
      <div className="p-4 bg-brand-50/30">
        <div className="text-xs font-semibold text-neutral-600 mb-2">{fieldLabel}</div>
        <div className="space-y-2">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Value"
            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            autoFocus
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Label (optional)"
            className="w-full px-3 py-2 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <label className="flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
            <input
              type="checkbox"
              checked={isPreferred}
              onChange={(e) => setIsPreferred(e.target.checked)}
              className="w-3.5 h-3.5 accent-brand-600"
            />
            Preferred
          </label>
          <div className="flex gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-brand-600 text-white text-xs font-semibold rounded-md hover:bg-brand-700 disabled:opacity-50"
            >
              {isSaving ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
              Save
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 rounded-md"
            >
              <X size={11} />
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between px-4 py-3 group hover:bg-neutral-50">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-xs font-semibold text-neutral-500">
            {fieldLabel}
          </span>
          {field.label && (
            <span className="text-[10px] font-medium text-neutral-400 bg-neutral-100 rounded px-1.5 py-0.5">
              {field.label}
            </span>
          )}
          {field.is_preferred && (
            <Star size={10} className="text-brand-500 fill-brand-500" />
          )}
        </div>
        <div className="text-sm text-neutral-900 font-mono truncate">
          {field.encrypted_value}
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => setIsEditing(true)}
          className="p-1.5 text-neutral-400 hover:text-brand-600 hover:bg-brand-50 rounded transition-colors"
        >
          <Pencil size={13} />
        </button>
        <button
          onClick={handleDelete}
          disabled={isDeleting}
          className="p-1.5 text-neutral-400 hover:text-error-700 hover:bg-error-50 rounded transition-colors"
        >
          {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
        </button>
      </div>
    </div>
  );
}
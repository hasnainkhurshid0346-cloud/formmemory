'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import type { CanonicalFieldType } from '@formmemory/types';
import { createField } from '@/app/(dashboard)/profiles/[id]/actions';
import {
  CATEGORY_ORDER,
  CATEGORY_LABELS,
  getFieldsInCategory,
  getFieldLabel,
  type FieldCategory,
} from '@/lib/field-categories';

interface Props {
  profileId: string;
  onClose: () => void;
}

export function AddFieldDialog({ profileId, onClose }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<'category' | 'field' | 'value'>('category');
  const [category, setCategory] = useState<FieldCategory | null>(null);
  const [canonicalField, setCanonicalField] = useState<CanonicalFieldType | null>(null);
  const [value, setValue] = useState('');
  const [label, setLabel] = useState('');
  const [isPreferred, setIsPreferred] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canonicalField) return;
    setError(null);
    setIsSaving(true);

    const result = await createField(
      profileId,
      canonicalField,
      value,
      label || null,
      isPreferred
    );

    setIsSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.refresh();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 backdrop-blur-sm p-4"
      onClick={() => !isSaving && onClose()}
    >
      <div
        className="bg-white rounded-2xl shadow-lg border border-neutral-150 w-full max-w-md max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-150">
          <div className="flex items-center gap-2">
            {step !== 'category' && (
              <button
                onClick={() => setStep(step === 'value' ? 'field' : 'category')}
                className="text-neutral-500 hover:text-neutral-800 p-1"
                disabled={isSaving}
              >
                <ArrowLeft size={14} />
              </button>
            )}
            <h2 className="text-base font-semibold text-neutral-900">
              {step === 'category' && 'Pick a category'}
              {step === 'field' && `${CATEGORY_LABELS[category!]} fields`}
              {step === 'value' && `Add ${getFieldLabel(canonicalField!)}`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-600 p-1"
            disabled={isSaving}
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">
          {step === 'category' && (
            <div className="grid grid-cols-2 gap-2">
              {CATEGORY_ORDER.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setCategory(cat);
                    setStep('field');
                  }}
                  className="text-left px-4 py-3 bg-brand-50 border border-brand-100 text-brand-700 text-sm font-semibold rounded-lg hover:bg-brand-100 transition-colors"
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          )}

          {step === 'field' && category && (
            <div className="grid grid-cols-1 gap-1.5">
              {getFieldsInCategory(category).map((field) => (
                <button
                  key={field}
                  onClick={() => {
                    setCanonicalField(field);
                    setStep('value');
                  }}
                  className="text-left px-3 py-2.5 bg-neutral-50 border border-neutral-150 text-neutral-800 text-sm font-medium rounded-lg hover:bg-neutral-100 transition-colors"
                >
                  {getFieldLabel(field)}
                </button>
              ))}
            </div>
          )}

          {step === 'value' && canonicalField && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 bg-error-50 border border-error-200 rounded-lg text-sm text-error-700">
                  <AlertCircle size={13} className="mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  Value
                </label>
                <input
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                  Label <span className="text-neutral-400 font-normal">(optional)</span>
                </label>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Personal, Work, University…"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPreferred}
                  onChange={(e) => setIsPreferred(e.target.checked)}
                  className="w-4 h-4 accent-brand-600"
                />
                Set as preferred
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !value.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-b from-brand-500 to-brand-600 text-white text-sm font-semibold rounded-lg shadow-brand disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Save field'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
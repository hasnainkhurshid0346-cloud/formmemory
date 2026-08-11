import type { CanonicalFieldType } from '@formmemory/types';
import { ProfileFieldRow } from './ProfileFieldRow';
import { getFieldLabel } from '@/lib/field-categories';

interface Field {
  id: string;
  canonical_field: string;
  label: string | null;
  encrypted_value: string;
  is_preferred: boolean;
}

interface Props {
  profileId: string;
  categoryLabel: string;
  fields: Field[];
}

export function ProfileFieldsSection({ profileId, categoryLabel, fields }: Props) {
  if (fields.length === 0) return null;

  return (
    <div>
      <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">
        {categoryLabel}
      </h3>
      <div className="bg-white border border-neutral-150 rounded-xl overflow-hidden">
        {fields.map((field, idx) => (
          <div
            key={field.id}
            className={idx > 0 ? 'border-t border-neutral-100' : ''}
          >
            <ProfileFieldRow
              profileId={profileId}
              field={field}
              fieldLabel={getFieldLabel(field.canonical_field as CanonicalFieldType)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
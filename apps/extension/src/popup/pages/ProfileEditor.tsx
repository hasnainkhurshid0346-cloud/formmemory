/**
 * ProfileEditor
 *
 * A compact editor for adding, editing, and deleting profile fields.
 * Organized by canonical field category.
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  X,
  Pencil,
} from 'lucide-react';
import type {
  CanonicalFieldType,
  ProfileField,
  UserProfile,
  UUID,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS, CANONICAL_FIELD_CATEGORIES } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ProfileEditorProps {
  onClose: () => void;
}

interface FieldsByCategory {
  [category: string]: ProfileField[];
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function ProfileEditor({ onClose }: ProfileEditorProps): React.ReactElement {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingType, setAddingType] = useState<CanonicalFieldType | null>(null);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<UUID | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void loadProfile();
  }, []);

  async function loadProfile(): Promise<void> {
    setLoading(true);
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_ACTIVE_PROFILE' });
      const typed = response as { success: boolean; data?: { profile: UserProfile | null } };
      if (typed.success && typed.data?.profile) {
        setProfile(typed.data.profile);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateField(
    canonicalField: CanonicalFieldType,
    value: string,
    label: string | null
  ): Promise<void> {
    if (!profile) return;
    setErrorMessage(null);

    const response = await chrome.runtime.sendMessage({
      type: 'CREATE_PROFILE_FIELD',
      payload: {
        profileId: profile.id,
        canonicalField,
        value,
        label,
      },
    });

    const typed = response as { success: boolean; error?: string };
    if (typed.success) {
      setAddingType(null);
      setShowAddPicker(false);
      await loadProfile();
    } else {
      setErrorMessage(typed.error ?? 'Could not save this field.');
    }
  }

  async function handleUpdateField(
    fieldId: UUID,
    value: string,
    label: string | null
  ): Promise<void> {
    setErrorMessage(null);

    const response = await chrome.runtime.sendMessage({
      type: 'UPDATE_PROFILE_FIELD',
      payload: { fieldId, value, label },
    });

    const typed = response as { success: boolean; error?: string };
    if (typed.success) {
      setEditingFieldId(null);
      await loadProfile();
    } else {
      setErrorMessage(typed.error ?? 'Could not update this field.');
    }
  }

  async function handleDeleteField(fieldId: UUID): Promise<void> {
    const response = await chrome.runtime.sendMessage({
      type: 'DELETE_PROFILE_FIELD',
      payload: { fieldId },
    });

    const typed = response as { success: boolean; error?: string };
    if (typed.success) {
      await loadProfile();
    } else {
      setErrorMessage(typed.error ?? 'Could not delete this field.');
    }
  }

  if (loading) {
    return (
      <div style={styles.container}>
        <EditorHeader onClose={onClose} />
        <div style={styles.emptyState}>Loading…</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div style={styles.container}>
        <EditorHeader onClose={onClose} />
        <div style={styles.emptyState}>No active profile found.</div>
      </div>
    );
  }

  const fieldsByCategory = groupByCategory(profile.fields);

  return (
    <div className="fade-in" style={styles.container}>
      <EditorHeader onClose={onClose} />

      <div style={styles.profileHeader}>
        <div style={styles.profileHeaderName}>{profile.name}</div>
        <div style={styles.profileHeaderCount}>
          {profile.fields.length} {profile.fields.length === 1 ? 'field' : 'fields'} stored
        </div>
      </div>

      {errorMessage && (
        <div style={styles.errorBanner}>
          <span>{errorMessage}</span>
          <button
            style={styles.errorBannerClose}
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss"
          >
            <X size={11} strokeWidth={2.5} />
          </button>
        </div>
      )}

      <div style={styles.scrollArea}>
        {profile.fields.length === 0 && !showAddPicker && (
          <div style={styles.emptyProfile}>
            <div style={styles.emptyTitle}>Your profile is empty</div>
            <div style={styles.emptySubtitle}>
              Add your personal information to autofill forms across the web.
            </div>
          </div>
        )}

        {Object.entries(fieldsByCategory).map(([category, fields]) => (
          <FieldCategorySection
            key={category}
            category={category}
            fields={fields}
            editingFieldId={editingFieldId}
            onStartEdit={setEditingFieldId}
            onCancelEdit={() => setEditingFieldId(null)}
            onSave={handleUpdateField}
            onDelete={handleDeleteField}
          />
        ))}

        {addingType && (
          <FieldEditor
            canonicalField={addingType}
            initialValue=""
            initialLabel=""
            onSave={(value, label) => handleCreateField(addingType, value, label)}
            onCancel={() => setAddingType(null)}
          />
        )}

        {showAddPicker && !addingType && (
          <AddFieldPicker
            onSelect={(type) => {
              setAddingType(type);
              setShowAddPicker(false);
            }}
            onCancel={() => setShowAddPicker(false)}
          />
        )}
      </div>

      {!showAddPicker && !addingType && (
        <div style={styles.footer}>
          <button style={styles.addButton} onClick={() => setShowAddPicker(true)}>
            <Plus size={14} strokeWidth={2.2} />
            Add field
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function EditorHeader({ onClose }: { onClose: () => void }): React.ReactElement {
  return (
    <header style={styles.header}>
      <button style={styles.headerBack} onClick={onClose} aria-label="Back">
        <ArrowLeft size={16} strokeWidth={1.8} />
      </button>
      <div style={styles.headerTitle}>Profile</div>
      <div style={{ width: 24 }} />
    </header>
  );
}

function FieldCategorySection(props: {
  category: string;
  fields: ProfileField[];
  editingFieldId: UUID | null;
  onStartEdit: (id: UUID) => void;
  onCancelEdit: () => void;
  onSave: (id: UUID, value: string, label: string | null) => Promise<void>;
  onDelete: (id: UUID) => Promise<void>;
}): React.ReactElement {
  return (
    <div style={styles.categorySection}>
      <div style={styles.categoryLabel}>{formatCategoryName(props.category)}</div>
      <div style={styles.fieldGroup}>
        {props.fields.map((field) => (
          <FieldRow
            key={field.id}
            field={field}
            isEditing={props.editingFieldId === field.id}
            onStartEdit={() => props.onStartEdit(field.id)}
            onCancelEdit={props.onCancelEdit}
            onSave={(value, label) => props.onSave(field.id, value, label)}
            onDelete={() => props.onDelete(field.id)}
          />
        ))}
      </div>
    </div>
  );
}

function FieldRow(props: {
  field: ProfileField;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSave: (value: string, label: string | null) => Promise<void>;
  onDelete: () => Promise<void>;
}): React.ReactElement {
  const [isHovered, setIsHovered] = useState(false);

  if (props.isEditing) {
    return (
      <FieldEditor
        canonicalField={props.field.canonicalField}
        initialValue={props.field.value}
        initialLabel={props.field.label ?? ''}
        onSave={props.onSave}
        onCancel={props.onCancelEdit}
      />
    );
  }

  return (
    <div
      style={styles.fieldRow}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={styles.fieldRowContent}>
        <div style={styles.fieldRowLabel}>
          {CANONICAL_FIELD_LABELS[props.field.canonicalField]}
          {props.field.label && (
            <span style={styles.fieldRowLabelHint}>· {props.field.label}</span>
          )}
        </div>
        <div style={styles.fieldRowValue}>{props.field.value}</div>
      </div>
      {isHovered && (
        <div style={styles.fieldRowActions}>
          <button
            style={styles.iconButton}
            onClick={props.onStartEdit}
            aria-label="Edit"
          >
            <Pencil size={11} strokeWidth={2} />
          </button>
          <button
            style={{ ...styles.iconButton, ...styles.iconButtonDanger }}
            onClick={props.onDelete}
            aria-label="Delete"
          >
            <Trash2 size={11} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}

function FieldEditor(props: {
  canonicalField: CanonicalFieldType;
  initialValue: string;
  initialLabel: string;
  onSave: (value: string, label: string | null) => Promise<void>;
  onCancel: () => void;
}): React.ReactElement {
  const [value, setValue] = useState(props.initialValue);
  const [label, setLabel] = useState(props.initialLabel);
  const [saving, setSaving] = useState(false);

  async function handleSave(): Promise<void> {
    if (!value.trim()) return;
    setSaving(true);
    try {
      await props.onSave(value.trim(), label.trim() || null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={styles.editorRow}>
      <div style={styles.editorRowType}>
        {CANONICAL_FIELD_LABELS[props.canonicalField]}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Value"
        style={styles.editorInput}
        autoFocus
      />
      <input
        type="text"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Label (optional, e.g., Work, Home)"
        style={styles.editorInput}
      />
      <div style={styles.editorActions}>
        <button
          style={styles.editorCancelButton}
          onClick={props.onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          style={styles.editorSaveButton}
          onClick={handleSave}
          disabled={saving || !value.trim()}
        >
          <Check size={12} strokeWidth={2.5} />
          {saving ? 'Saving' : 'Save'}
        </button>
      </div>
    </div>
  );
}

function AddFieldPicker(props: {
  onSelect: (type: CanonicalFieldType) => void;
  onCancel: () => void;
}): React.ReactElement {
  // Present the most commonly-used canonical fields
  const commonFields: CanonicalFieldType[] = [
    'FIRST_NAME',
    'LAST_NAME',
    'FULL_NAME',
    'EMAIL',
    'PHONE',
    'STREET_ADDRESS',
    'CITY',
    'STATE',
    'POSTAL_CODE',
    'COUNTRY',
    'DATE_OF_BIRTH',
    'UNIVERSITY',
    'DEGREE',
    'MAJOR',
    'GRADUATION_YEAR',
    'COMPANY',
    'JOB_TITLE',
  ];

  return (
    <div style={styles.pickerContainer}>
      <div style={styles.pickerHeader}>
        <span>Choose field type</span>
        <button
          style={styles.pickerCancel}
          onClick={props.onCancel}
          aria-label="Cancel"
        >
          <X size={12} strokeWidth={2.5} />
        </button>
      </div>
      <div style={styles.pickerGrid}>
        {commonFields.map((type) => (
          <button
            key={type}
            style={styles.pickerItem}
            onClick={() => props.onSelect(type)}
          >
            {CANONICAL_FIELD_LABELS[type]}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function groupByCategory(fields: ProfileField[]): FieldsByCategory {
  const grouped: FieldsByCategory = {};
  for (const field of fields) {
    const category = CANONICAL_FIELD_CATEGORIES[field.canonicalField] ?? 'custom';
    if (!grouped[category]) grouped[category] = [];
    grouped[category]!.push(field);
  }
  return grouped;
}

function formatCategoryName(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  container: {
    width: '100%',
    minHeight: 520,
    display: 'flex',
    flexDirection: 'column' as const,
    backgroundColor: 'var(--bg-app)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 12px',
    backgroundColor: 'var(--bg-surface)',
    borderBottom: '1px solid var(--border-subtle)',
  },
  headerBack: {
    width: 28,
    height: 28,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    background: 'none',
    border: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  },
  headerTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text-primary)',
    letterSpacing: '-0.01em',
  },
  profileHeader: {
    padding: '14px 16px',
    backgroundColor: 'var(--bg-surface)',
    borderBottom: '1px solid var(--border-subtle)',
  },
  profileHeaderName: {
    fontSize: 15,
    fontWeight: 600,
    color: 'var(--text-primary)',
    letterSpacing: '-0.02em',
  },
  profileHeaderCount: {
    fontSize: 11,
    color: 'var(--text-tertiary)',
    marginTop: 2,
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    margin: '10px 12px 0',
    fontSize: 11,
    color: '#B42318',
    backgroundColor: '#FEF3F2',
    border: '1px solid #FECDCA',
    borderRadius: 'var(--radius-md)',
    fontWeight: 500,
  },
  errorBannerClose: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 'auto',
    width: 18,
    height: 18,
    padding: 0,
    background: 'none',
    border: 'none',
    color: '#B42318',
    cursor: 'pointer',
    borderRadius: 'var(--radius-sm)',
  },
  scrollArea: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '10px 12px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 14,
  },
  emptyState: {
    padding: 24,
    textAlign: 'center' as const,
    color: 'var(--text-tertiary)',
    fontSize: 12,
  },
  emptyProfile: {
    padding: '32px 16px',
    textAlign: 'center' as const,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text-primary)',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11.5,
    color: 'var(--text-tertiary)',
    lineHeight: 1.5,
  },
  categorySection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  categoryLabel: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    padding: '0 4px 4px',
  },
  fieldGroup: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xs)',
    overflow: 'hidden' as const,
  },
  fieldRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: '10px 12px',
    borderBottom: '1px solid var(--border-subtle)',
    transition: 'background-color var(--duration-fast) var(--ease-out)',
  },
  fieldRowContent: {
    flex: 1,
    minWidth: 0,
  },
  fieldRowLabel: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    marginBottom: 2,
  },
  fieldRowLabelHint: {
    fontWeight: 400,
    textTransform: 'none' as const,
    letterSpacing: 0,
    marginLeft: 4,
  },
  fieldRowValue: {
    fontSize: 13,
    color: 'var(--text-primary)',
    fontWeight: 500,
    letterSpacing: '-0.005em',
    overflow: 'hidden' as const,
    textOverflow: 'ellipsis' as const,
    whiteSpace: 'nowrap' as const,
  },
  fieldRowActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  iconButton: {
    width: 24,
    height: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    background: 'var(--neutral-50)',
    border: '1px solid var(--border-subtle)',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  },
  iconButtonDanger: {
    color: '#B42318',
  },
  editorRow: {
    padding: 12,
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  },
  editorRowType: {
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--brand-700)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
  },
  editorInput: {
    width: '100%',
    padding: '8px 10px',
    fontSize: 12,
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-sm)',
    outline: 'none',
    letterSpacing: '-0.005em',
  },
  editorActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 2,
  },
  editorCancelButton: {
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--text-secondary)',
    background: 'none',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
  },
  editorSaveButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 600,
    color: '#fff',
    background: 'var(--brand-600)',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
  },
  pickerContainer: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-sm)',
    overflow: 'hidden' as const,
  },
  pickerHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-primary)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    borderBottom: '1px solid var(--border-subtle)',
  },
  pickerCancel: {
    width: 20,
    height: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'none',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-tertiary)',
    cursor: 'pointer',
  },
  pickerGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
    padding: 8,
  },
  pickerItem: {
    padding: '8px 10px',
    fontSize: 11.5,
    color: 'var(--text-primary)',
    fontWeight: 500,
    backgroundColor: 'var(--neutral-50)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    textAlign: 'left' as const,
    cursor: 'pointer',
    letterSpacing: '-0.005em',
  },
  footer: {
    padding: 12,
    backgroundColor: 'var(--bg-surface)',
    borderTop: '1px solid var(--border-subtle)',
  },
  addButton: {
    width: '100%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '10px 16px',
    fontSize: 12.5,
    fontWeight: 600,
    color: '#fff',
    background: 'linear-gradient(180deg, var(--brand-500) 0%, var(--brand-600) 100%)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    boxShadow: 'var(--shadow-brand)',
    letterSpacing: '-0.005em',
  },
} as const;
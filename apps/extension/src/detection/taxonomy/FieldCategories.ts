/**
 * FieldCategories
 *
 * WHAT: Richer metadata about each canonical field category.
 *       Grouping order, icons, and descriptions used by the UI.
 * WHY:  The types package defines what fields exist. This file
 *       decides how to present them in the dashboard and popup.
 *
 * We keep presentation metadata OUT of the shared types package
 * because the types package is used by both extension and dashboard,
 * and presentation choices may differ between them.
 */

import type { CanonicalFieldCategory } from '@formmemory/types';

// ─── Category Metadata ────────────────────────────────────────────────────────

export interface CategoryMetadata {
  key: CanonicalFieldCategory;
  label: string;
  description: string;
  /** Display order in the UI. Lower numbers appear first. */
  sortOrder: number;
  /** Lucide icon name used to represent this category. */
  iconName: string;
}

/**
 * Metadata for every field category.
 * Sorted here in the intended display order.
 */
export const CATEGORY_METADATA: readonly CategoryMetadata[] = [
  {
    key: 'identity',
    label: 'Identity',
    description: 'Your name and how you introduce yourself.',
    sortOrder: 10,
    iconName: 'User',
  },
  {
    key: 'contact',
    label: 'Contact',
    description: 'How people can reach you.',
    sortOrder: 20,
    iconName: 'Mail',
  },
  {
    key: 'address',
    label: 'Address',
    description: 'Your postal and mailing addresses.',
    sortOrder: 30,
    iconName: 'MapPin',
  },
  {
    key: 'education',
    label: 'Education',
    description: 'Your academic background.',
    sortOrder: 40,
    iconName: 'GraduationCap',
  },
  {
    key: 'employment',
    label: 'Employment',
    description: 'Your professional information.',
    sortOrder: 50,
    iconName: 'Briefcase',
  },
  {
    key: 'personal',
    label: 'Personal',
    description: 'Personal details you may share on some forms.',
    sortOrder: 60,
    iconName: 'IdCard',
  },
  {
    key: 'document',
    label: 'Documents',
    description: 'Identity documents. Stored manually only, never auto-learned.',
    sortOrder: 70,
    iconName: 'FileText',
  },
  {
    key: 'family',
    label: 'Family & Emergency',
    description: 'Family members and emergency contacts.',
    sortOrder: 80,
    iconName: 'Users',
  },
  {
    key: 'custom',
    label: 'Custom Fields',
    description: 'Anything else you want FormMemory to remember.',
    sortOrder: 90,
    iconName: 'Plus',
  },
] as const;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Look up metadata for a specific category.
 */
export function getCategoryMetadata(
  category: CanonicalFieldCategory
): CategoryMetadata {
  const found = CATEGORY_METADATA.find((c) => c.key === category);
  if (!found) {
    // This should never happen — CanonicalFieldCategory is a closed union.
    // If it does, return a safe fallback.
    return {
      key: category,
      label: category,
      description: '',
      sortOrder: 999,
      iconName: 'HelpCircle',
    };
  }
  return found;
}
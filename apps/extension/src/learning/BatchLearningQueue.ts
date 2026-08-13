/**
 * BatchLearningQueue
 *
 * Session-scoped in-memory queue of pending learning entries.
 * Collects new values as the user types across a form, so we can
 * show ONE consolidated prompt at the right moment instead of
 * interrupting the user after every field.
 *
 * Not persisted to disk — a page refresh clears the queue.
 *
 * v2: Supports "restore last dismissed" for undo toast.
 */

import type { CanonicalFieldType, FieldDescriptor } from '@formmemory/types';

export interface BatchLearningEntry {
  id: string;
  fieldId: string;
  canonicalField: CanonicalFieldType;
  fieldLabel: string;
  value: string;
  label: string | null;
  descriptor: FieldDescriptor;
  detectedAt: number;
  included: boolean;
}

class BatchLearningQueueImpl {
  private entries = new Map<string, BatchLearningEntry>();
  private lastDismissed: BatchLearningEntry[] = [];
  private listeners = new Set<() => void>();

  upsert(entry: Omit<BatchLearningEntry, 'id' | 'detectedAt' | 'included'>): void {
    const existing = this.findByFieldId(entry.fieldId);

    if (existing) {
      existing.value = entry.value;
      existing.canonicalField = entry.canonicalField;
      existing.fieldLabel = entry.fieldLabel;
      existing.label = entry.label;
      existing.detectedAt = Date.now();
    } else {
      const newEntry: BatchLearningEntry = {
        id: crypto.randomUUID(),
        fieldId: entry.fieldId,
        canonicalField: entry.canonicalField,
        fieldLabel: entry.fieldLabel,
        value: entry.value,
        label: entry.label,
        descriptor: entry.descriptor,
        detectedAt: Date.now(),
        included: true,
      };
      this.entries.set(newEntry.id, newEntry);
    }

    this.notify();
  }

  remove(id: string): void {
    this.entries.delete(id);
    this.notify();
  }

  toggleIncluded(id: string, included: boolean): void {
    const entry = this.entries.get(id);
    if (entry) {
      entry.included = included;
      this.notify();
    }
  }

  updateValue(id: string, newValue: string, newLabel?: string | null): void {
    const entry = this.entries.get(id);
    if (entry) {
      entry.value = newValue;
      if (newLabel !== undefined) entry.label = newLabel;
      this.notify();
    }
  }

  getAll(): BatchLearningEntry[] {
    return Array.from(this.entries.values()).sort(
      (a, b) => a.detectedAt - b.detectedAt
    );
  }

  getIncluded(): BatchLearningEntry[] {
    return this.getAll().filter((e) => e.included);
  }

  /**
   * Dismiss all entries but remember them for a possible undo.
   * Does NOT invoke RejectionMemory — that's a separate explicit action.
   */
  dismissAll(): void {
    this.lastDismissed = this.getAll();
    this.entries.clear();
    this.notify();
  }

  /**
   * Restore the most recently dismissed entries (undo).
   * Returns true if any entries were restored.
   */
  restoreLastDismissed(): boolean {
    if (this.lastDismissed.length === 0) return false;

    for (const entry of this.lastDismissed) {
      this.entries.set(entry.id, {
        ...entry,
        included: true, // restore as included
      });
    }

    this.lastDismissed = [];
    this.notify();
    return true;
  }

  clear(): void {
    this.entries.clear();
    this.lastDismissed = [];
    this.notify();
  }

  count(): number {
    return this.entries.size;
  }

  isEmpty(): boolean {
    return this.entries.size === 0;
  }

  hasDismissed(): boolean {
    return this.lastDismissed.length > 0;
  }

  dismissedCount(): number {
    return this.lastDismissed.length;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // swallow
      }
    }
  }

  private findByFieldId(fieldId: string): BatchLearningEntry | undefined {
    for (const entry of this.entries.values()) {
      if (entry.fieldId === fieldId) return entry;
    }
    return undefined;
  }
}

export const batchLearningQueue = new BatchLearningQueueImpl();
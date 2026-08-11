/**
 * FieldWatcher
 *
 * WHAT: Attaches blur listeners to detected fields so the Learning Engine
 *       can react when a user finishes editing.
 * WHY:  We want to know "the user just finished with this field" without
 *       polling. Blur is the browser-native signal for that.
 * HOW:  Given a list of FieldDescriptors, resolve their DOM elements
 *       and attach blur handlers. Store cleanup functions so watchers
 *       can be replaced when the field list changes.
 *
 * PERFORMANCE:
 * We only attach listeners to fields that are not sensitive, not invisible,
 * and have a classified canonical type. This keeps the listener count small.
 */

import type { FieldDescriptor } from '@formmemory/types';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface WatcherOptions {
  /** Called when a field is blurred (user finished typing). */
  onFieldBlurred: (descriptorId: string, currentValue: string) => void;
}

// ─── Watcher ─────────────────────────────────────────────────────────────────

export class FieldWatcher {
  private cleanupFns: Array<() => void> = [];

  constructor(private options: WatcherOptions) {}

  /**
   * Update the set of watched fields.
   * Any previously-watched fields are unhooked first.
   */
  watch(descriptors: FieldDescriptor[]): void {
    this.stop();

    for (const descriptor of descriptors) {
      // Skip fields we should never learn from at the earliest layer
      if (descriptor.isSensitive) continue;
      if (!descriptor.isVisible) continue;

      const element = this.resolveElement(descriptor.selector);
      if (!element) continue;

      const handler = (): void => {
        const value = extractValue(element);
        if (value === null || value.trim().length === 0) return;
        this.options.onFieldBlurred(descriptor.id, value);
      };

      element.addEventListener('blur', handler, { passive: true });

      this.cleanupFns.push(() => {
        element.removeEventListener('blur', handler);
      });
    }
  }

  /**
   * Remove all listeners.
   */
  stop(): void {
    for (const cleanup of this.cleanupFns) cleanup();
    this.cleanupFns = [];
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private resolveElement(selector: string): HTMLElement | null {
    try {
      const el = document.querySelector(selector);
      if (el instanceof HTMLElement) return el;
      return null;
    } catch {
      return null;
    }
  }
}

// ─── Value Extraction ────────────────────────────────────────────────────────

function extractValue(element: HTMLElement): string | null {
  if (element instanceof HTMLInputElement) return element.value;
  if (element instanceof HTMLTextAreaElement) return element.value;
  if (element instanceof HTMLSelectElement) {
    const option = element.options[element.selectedIndex];
    return option?.text ?? element.value;
  }
  return null;
}
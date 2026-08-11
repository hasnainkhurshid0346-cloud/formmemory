/**
 * FormDetector
 *
 * WHAT: The main entry point for form detection.
 * WHY:  Coordinates all the specialized detectors — scanning,
 *       extraction, mutation watching — into a single API.
 * HOW:  Provides `start()` to begin detection and a callback
 *       whenever the set of detected fields changes.
 */

import type { FieldDescriptor } from '@formmemory/types';
import { extractFieldDescriptor } from './FieldExtractor';
import { MutationWatcher } from './MutationWatcher';
import { deepQuerySelectorAll } from './ShadowDomWalker';

const FIELD_SELECTOR = 'input, select, textarea';

export interface FormDetectorOptions {
  /**
   * Called whenever the set of detected fields changes
   * (after initial scan and after each mutation-triggered rescan).
   */
  onFieldsUpdated: (fields: FieldDescriptor[]) => void;
}

export class FormDetector {
  private mutationWatcher: MutationWatcher | null = null;
  private currentFields: FieldDescriptor[] = [];
  private started = false;

  constructor(private options: FormDetectorOptions) {}

  /**
   * Start the form detector.
   * Performs an initial scan and starts watching for changes.
   */
  start(): void {
    if (this.started) return;
    this.started = true;

    // Do an initial scan once the DOM is stable
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.performScan());
    } else {
      // Give the page a moment to render
      window.setTimeout(() => this.performScan(), 100);
    }

    // Watch for mutations
    this.mutationWatcher = new MutationWatcher({
      onFieldsChanged: () => this.performScan(),
    });
    this.mutationWatcher.start();
  }

  /**
   * Stop the detector and clean up resources.
   */
  stop(): void {
    this.mutationWatcher?.stop();
    this.mutationWatcher = null;
    this.currentFields = [];
    this.started = false;
  }

  /**
   * Get the currently detected fields.
   */
  getFields(): FieldDescriptor[] {
    return [...this.currentFields];
  }

  /**
   * Force a rescan (useful for testing or manual trigger).
   */
  rescan(): void {
    this.performScan();
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private performScan(): void {
    const startTime = performance.now();

    // Query both regular DOM and Shadow DOM
    const elements = deepQuerySelectorAll(document, FIELD_SELECTOR);

    const fields: FieldDescriptor[] = [];

    for (const element of elements) {
      if (!(element instanceof HTMLElement)) continue;

      const descriptor = extractFieldDescriptor(element);
      if (descriptor) {
        fields.push(descriptor);
      }
    }

    const duration = performance.now() - startTime;

    // Only notify if the field set actually changed
    if (this.fieldsChanged(fields)) {
      this.currentFields = fields;
      this.options.onFieldsUpdated(fields);
    }

    // Development-only diagnostic — logged at info level so it stays quiet in prod
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.info(
        `[FormMemory] Detected ${fields.length} fields in ${duration.toFixed(1)}ms`
      );
    }
  }

  /**
   * Compare current fields to new fields to decide if update is needed.
   * We use a shallow comparison based on field IDs and selectors.
   */
  private fieldsChanged(newFields: FieldDescriptor[]): boolean {
    if (newFields.length !== this.currentFields.length) return true;

    const currentSelectors = new Set(this.currentFields.map((f) => f.selector));
    const newSelectors = new Set(newFields.map((f) => f.selector));

    if (currentSelectors.size !== newSelectors.size) return true;

    for (const selector of newSelectors) {
      if (!currentSelectors.has(selector)) return true;
    }

    return false;
  }
}
/**
 * MutationWatcher
 *
 * WHAT: Watches the DOM for new form fields being added.
 * WHY:  Modern web apps (React, Vue, Angular) do not render everything
 *       upfront. Multi-step forms, modals, dynamic sections all add
 *       fields after the page loads.
 * HOW:  MutationObserver watches for DOM changes, then debounces
 *       to trigger a rescan.
 *
 * PERFORMANCE:
 * Without debouncing, this callback fires thousands of times per
 * second on dynamic pages. Debouncing batches mutations into
 * one scan every 300ms max.
 */

const DEBOUNCE_MS = 300;

export interface MutationWatcherOptions {
  /**
   * Callback fired when field-relevant mutations occur.
   * Called at most once per DEBOUNCE_MS milliseconds.
   */
  onFieldsChanged: () => void;
}

export class MutationWatcher {
  private observer: MutationObserver | null = null;
  private debounceTimer: number | null = null;
  private started = false;

  constructor(private options: MutationWatcherOptions) {}

  /**
   * Start watching the document for DOM mutations.
   */
  start(): void {
    if (this.started) return;
    this.started = true;

    this.observer = new MutationObserver((mutations) => {
      if (!this.hasRelevantMutation(mutations)) return;
      this.scheduleCallback();
    });

    this.observer.observe(document.body, {
      childList: true,   // additions/removals of child elements
      subtree: true,     // watch entire subtree, not just direct children
      attributes: false, // we do not care about attribute changes for detection
    });
  }

  /**
   * Stop watching. Call this if the extension is being disabled
   * or unloaded.
   */
  stop(): void {
    this.observer?.disconnect();
    this.observer = null;

    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    this.started = false;
  }

  /**
   * Check if any mutation involves a form field being added or removed.
   * Filters out irrelevant DOM churn (text content updates, wrapper divs).
   */
  private hasRelevantMutation(mutations: MutationRecord[]): boolean {
    for (const mutation of mutations) {
      if (mutation.type !== 'childList') continue;

      // Check added nodes
      for (const node of Array.from(mutation.addedNodes)) {
        if (this.isOrContainsFormField(node)) return true;
      }

      // Check removed nodes (may affect our tracked fields)
      for (const node of Array.from(mutation.removedNodes)) {
        if (this.isOrContainsFormField(node)) return true;
      }
    }

    return false;
  }

  private isOrContainsFormField(node: Node): boolean {
    if (node.nodeType !== Node.ELEMENT_NODE) return false;

    const element = node as Element;

    // Is the node itself a form field?
    if (this.isFieldTag(element.tagName)) return true;

    // Does it contain form fields?
    try {
      const nested = element.querySelector('input, select, textarea');
      return nested !== null;
    } catch {
      return false;
    }
  }

  private isFieldTag(tagName: string): boolean {
    return tagName === 'INPUT' || tagName === 'SELECT' || tagName === 'TEXTAREA';
  }

  private scheduleCallback(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      this.options.onFieldsChanged();
    }, DEBOUNCE_MS);
  }
}
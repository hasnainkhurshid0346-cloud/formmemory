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

/**
 * MutationWatcher
 * Watches the DOM for dynamic changes (new elements or visibility toggles).
 */

export class MutationWatcher {
  private observer: MutationObserver | null = null;
  private onChangeCallback: () => void;
  private debounceTimer: number | null = null;

  constructor(onChangeCallback: () => void) {
    this.onChangeCallback = onChangeCallback;
  }

  start(): void {
    if (this.observer) return;

    this.observer = new MutationObserver((mutations) => {
      let shouldRescan = false;

      for (const mutation of mutations) {
        // 1. New nodes added or removed
        if (mutation.type === 'childList' && (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0)) {
          shouldRescan = true;
          break;
        }

        // 2. Class, style, or hidden attributes changed (multi-step step transitions)
        if (mutation.type === 'attributes') {
          const attr = mutation.attributeName;
          if (attr === 'class' || attr === 'style' || attr === 'hidden' || attr === 'aria-hidden') {
            shouldRescan = true;
            break;
          }
        }
      }

      if (shouldRescan) {
        this.debouncedTrigger();
      }
    });

    // Observe child additions/removals AND attribute changes on the entire document
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'disabled'],
    });
  }

  private debouncedTrigger(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
    }

    // Debounce 250ms so rapid DOM changes settle before re-scanning
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = null;
      this.onChangeCallback();
    }, 250);
  }

  stop(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }
}
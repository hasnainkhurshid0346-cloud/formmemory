/**
 * BatchTriggerDetector
 *
 * Watches for signals that the user has finished with a form:
 *   - Form submit button clicked
 *   - Page is about to unload
 *   - Long period of idle time
 *
 * When triggered AND the queue is non-empty AND session is not dismissed,
 * invokes the callback (which shows the batch prompt).
 *
 * v2: Session-dismissal support — once user clicks "Not now" or the toast
 *     auto-dismisses, the trigger stops firing for the rest of this page
 *     visit. Refresh the page to reset.
 */

import { createLogger } from '../shared/logger';

const log = createLogger('Learning');

const IDLE_TIMEOUT_MS = 45_000;

interface BatchTriggerDetectorOptions {
  onTrigger: (reason: 'submit' | 'unload' | 'idle') => void;
  isQueueEmpty: () => boolean;
  onBeforeTrigger?: () => void;  // flush pending debounces
}

export class BatchTriggerDetector {
  private idleTimer: number | null = null;
  private unloadListener: (() => void) | null = null;
  private clickListener: ((e: MouseEvent) => void) | null = null;
  private opts: BatchTriggerDetectorOptions;
  private sessionDismissed = false;  // ← NEW

  constructor(opts: BatchTriggerDetectorOptions) {
    this.opts = opts;
  }

  start(): void {
    document.addEventListener('submit', this.handleFormSubmit, true);

    this.clickListener = (e: MouseEvent) => this.handleGlobalClick(e);
    document.addEventListener('click', this.clickListener, true);

    this.unloadListener = () => this.handleUnload();
    window.addEventListener('beforeunload', this.unloadListener);
    window.addEventListener('pagehide', this.unloadListener);

    log.info('Batch trigger detector started');
  }

  stop(): void {
    document.removeEventListener('submit', this.handleFormSubmit, true);

    if (this.clickListener) {
      document.removeEventListener('click', this.clickListener, true);
    }

    if (this.unloadListener) {
      window.removeEventListener('beforeunload', this.unloadListener);
      window.removeEventListener('pagehide', this.unloadListener);
    }

    this.cancelIdleTimer();
  }

  /**
   * Called by LearningEngine every time a new value is queued.
   * Resets the idle timer (unless session is dismissed).
   */
  onQueueActivity(): void {
    if (this.sessionDismissed) return;

    this.cancelIdleTimer();
    this.idleTimer = window.setTimeout(() => {
  if (this.sessionDismissed) return;
  this.opts.onBeforeTrigger?.();
  if (!this.opts.isQueueEmpty()) {
    log.info('Idle timeout — showing batch prompt');
    this.opts.onTrigger('idle');
  }
}, IDLE_TIMEOUT_MS);
  }

  /**
   * Mark this session as dismissed. No more prompts will appear
   * until the user refreshes the page or navigates.
   */
  markSessionDismissed(): void {
    log.info('Session marked as dismissed — no more prompts this visit');
    this.sessionDismissed = true;
    this.cancelIdleTimer();
  }

  /**
   * Reset session dismissal (rarely needed — mainly for testing).
   */
  resetSessionDismissal(): void {
    this.sessionDismissed = false;
    log.info('Session dismissal reset');
  }

  private handleFormSubmit = (): void => {
  if (this.sessionDismissed) return;

  // Flush any pending debounces so all recently-typed values
  // are in the queue before we check if it's empty
  this.opts.onBeforeTrigger?.();

  if (this.opts.isQueueEmpty()) return;
  log.info('Form submit detected — showing batch prompt');
  this.opts.onTrigger('submit');
};

  private handleGlobalClick(e: MouseEvent): void {
    if (this.sessionDismissed) return;

    const target = e.target as HTMLElement | null;
    if (!target) return;

    const clickable = target.closest('button, input[type="submit"], input[type="button"], a');
    if (!clickable) return;

    const text = (clickable.textContent ?? '').trim().toLowerCase();
    const type = (clickable as HTMLInputElement).type?.toLowerCase() ?? '';

    const isSubmit =
      type === 'submit' ||
      /^(submit|send|apply|register|sign\s?up|create|save|continue|next|confirm|checkout|order|pay)/i.test(
        text
      );

    if (isSubmit) {
  this.opts.onBeforeTrigger?.();
  if (!this.opts.isQueueEmpty()) {
    log.info(`Submit-like button clicked ("${text.slice(0, 30)}") — showing batch prompt`);
    this.opts.onTrigger('submit');
  }
}
  }

  private handleUnload(): void {
    if (this.opts.isQueueEmpty()) return;
    log.info('Page unloading with pending queue — MVP loses these entries');
  }

  private cancelIdleTimer(): void {
    if (this.idleTimer !== null) {
      window.clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}
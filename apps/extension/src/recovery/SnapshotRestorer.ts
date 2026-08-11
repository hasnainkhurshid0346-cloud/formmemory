/**
 * SnapshotRestorer
 *
 * WHAT: Writes recovered field values back into a page's DOM.
 * WHY:  When the user clicks Restore, we replay every saved value.
 * HOW:  Reuses the DomFiller from the Autofill Engine (same framework-safe
 *       event dispatch).
 */

import { fillElement } from '../autofill/DomFiller';
import { highlightFilledElement } from '../autofill/FillHighlighter';
import { createLogger } from '../shared/logger';

const log = createLogger('Recovery');

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RestoreItem {
  selector: string;
  value: string;
}

export interface RestoreSummary {
  attempted: number;
  restored: number;
  failed: number;
}

// ─── API ─────────────────────────────────────────────────────────────────────

export class SnapshotRestorer {
  restore(items: RestoreItem[]): RestoreSummary {
    let restored = 0;
    let failed = 0;

    for (const item of items) {
      let element: Element | null = null;
      try {
        element = document.querySelector(item.selector);
      } catch {
        failed++;
        continue;
      }

      if (!element) {
        failed++;
        continue;
      }

      const outcome = fillElement(element, item.value);
      if (outcome.ok) {
        restored++;
        try {
          highlightFilledElement(element);
        } catch {
          // decorative — do not fail on this
        }
      } else {
        failed++;
      }
    }

    log.info(`Restored ${restored} of ${items.length} fields (${failed} failed)`);

    return {
      attempted: items.length,
      restored,
      failed,
    };
  }
}
/**
 * DebugOverlay
 *
 * WHAT: Injects a floating debug panel next to each detected form field.
 *       Shows classification, confidence, reasons, safety gates,
 *       and matched value for each field.
 *
 * WHY:  Development and debugging without opening DevTools every time.
 *       Makes the Field Intelligence Engine's reasoning visible in-context.
 *
 * HOW:  Each overlay is a Shadow DOM root attached to a positioned wrapper
 *       div inserted next to the target field in the DOM. Using Shadow DOM
 *       prevents the host page's CSS from interfering with the overlay.
 *
 * DESIGN:
 *   - One DebugOverlayManager per content script context
 *   - Tracks all active overlays by field descriptor ID
 *   - Rebuilds overlays when field data changes
 *   - Cleans up fully when debug mode is disabled
 */

import type {
  AutofillDecision,
  FieldClassification,
  FieldDescriptor,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';
import { safetyEngine } from '../safety/SafetyEngine';
import { buildFormContext } from '../safety/FormContext';
import { DEBUG_OVERLAY_CSS } from './DebugOverlayStyles';

// ─── Types ────────────────────────────────────────────────────────────────────

interface OverlayEntry {
  wrapper: HTMLDivElement;
  shadowRoot: ShadowRoot;
  fieldId: string;
}

interface OverlayData {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  decision: AutofillDecision;
}

// ─── Manager ─────────────────────────────────────────────────────────────────

export class DebugOverlayManager {
  private overlays = new Map<string, OverlayEntry>();
  private resizeObserver: ResizeObserver | null = null;
  private scrollHandler: (() => void) | null = null;

  /**
   * Render or update overlays for all detected fields.
   * Safe to call multiple times — existing overlays are updated in place.
   */
  render(
    fields: FieldDescriptor[],
    classifications: FieldClassification[],
    decisions: AutofillDecision[]
  ): void {
    const currentIds = new Set(fields.map((f) => f.id));

    // Remove overlays for fields that no longer exist
    for (const [id, entry] of this.overlays) {
      if (!currentIds.has(id)) {
        this.removeOverlay(entry);
        this.overlays.delete(id);
      }
    }

    // Create or update overlays
    fields.forEach((descriptor, index) => {
      const classification = classifications[index];
      const decision = decisions[index];

      if (!classification || !decision) return;

      const data: OverlayData = { descriptor, classification, decision };
      const existing = this.overlays.get(descriptor.id);

      if (existing) {
        this.updateOverlay(existing, data);
      } else {
        const entry = this.createOverlay(data);
        if (entry) {
          this.overlays.set(descriptor.id, entry);
        }
      }
    });

    this.setupPositionTracking();
  }

  /**
   * Remove all overlays and stop tracking.
   * Called when debug mode is disabled.
   */
  destroy(): void {
    for (const entry of this.overlays.values()) {
      this.removeOverlay(entry);
    }
    this.overlays.clear();
    this.teardownPositionTracking();
  }

  // ─── Overlay Creation ─────────────────────────────────────────────────────

  private createOverlay(data: OverlayData): OverlayEntry | null {
    const element = this.findElement(data.descriptor);
    if (!element) return null;

    // Create wrapper positioned relative to the field
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-fm-debug', data.descriptor.id);
    wrapper.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 0;
      height: 0;
      overflow: visible;
      pointer-events: none;
      z-index: 2147483647;
    `;

    // Attach Shadow DOM to isolate styles
    const shadowRoot = wrapper.attachShadow({ mode: 'open' });

    // Inject styles
    const styleEl = document.createElement('style');
    styleEl.textContent = DEBUG_OVERLAY_CSS;
    shadowRoot.appendChild(styleEl);

    // Build content
    const content = this.buildOverlayContent(data);
    shadowRoot.appendChild(content);

    // Insert wrapper into the document
    const insertionTarget = this.getInsertionTarget(element);
    insertionTarget.parentElement?.insertBefore(wrapper, insertionTarget);

    // Position it
    this.positionWrapper(wrapper, element);

    return { wrapper, shadowRoot, fieldId: data.descriptor.id };
  }

  private updateOverlay(entry: OverlayEntry, data: OverlayData): void {
    // Replace content (keep style element)
    const existingContent = entry.shadowRoot.querySelector('.fm-debug-wrapper');
    if (existingContent) {
      existingContent.remove();
    }

    const content = this.buildOverlayContent(data);
    entry.shadowRoot.appendChild(content);

    // Re-position
    const element = this.findElement(data.descriptor);
    if (element) {
      this.positionWrapper(entry.wrapper, element);
    }
  }

  private removeOverlay(entry: OverlayEntry): void {
    try {
      entry.wrapper.remove();
    } catch {
      // Element may already be gone
    }
  }

  // ─── Content Building ─────────────────────────────────────────────────────

  private buildOverlayContent(data: OverlayData): HTMLDivElement {
    const { descriptor, classification, decision } = data;

    // Compute safety decisions
    const context = buildFormContext(
      [classification],
      descriptor.domain
    );

    const safetyInput = { descriptor, classification, context };
    const learnDecision = safetyEngine.shouldLearn(safetyInput);
    const autofillDecision = safetyEngine.shouldAutofill(safetyInput);
    const syncDecision = safetyEngine.shouldSync(safetyInput);

    const wrapper = document.createElement('div');
    wrapper.className = 'fm-debug-wrapper';

    // ── Field highlight ring ──
    const highlight = document.createElement('div');
    highlight.className = [
      'fm-field-highlight',
      classification.isSensitive ? 'sensitive' : '',
      classification.canonicalField === 'UNKNOWN' ? 'unknown' : '',
    ]
      .filter(Boolean)
      .join(' ');
    wrapper.appendChild(highlight);

    // ── Panel ──
    const panel = document.createElement('div');
    panel.className = 'fm-debug-panel';

    // Header
    panel.appendChild(this.buildHeader(descriptor));
    panel.appendChild(this.buildDivider());

    // Field section
    panel.appendChild(
      this.buildSection('Field', [
        this.buildRow('Label', descriptor.label ?? '—', 'muted'),
        this.buildRow('Type', descriptor.htmlType, 'muted'),
        this.buildRow('Name', descriptor.htmlName ?? '—', 'muted'),
        this.buildRow('Autocomplete', descriptor.autocomplete ?? '—', 'muted'),
      ])
    );

    panel.appendChild(this.buildDivider());

    // Classification section
    const canonicalLabel =
      classification.canonicalField === 'UNKNOWN'
        ? 'Unknown'
        : (CANONICAL_FIELD_LABELS[
            classification.canonicalField as keyof typeof CANONICAL_FIELD_LABELS
          ] ?? classification.canonicalField);

    const confidenceColor = this.getConfidenceColor(classification.confidence);

    panel.appendChild(
      this.buildSection('Classification', [
        this.buildRow('Canonical', canonicalLabel, 'brand'),
        this.buildRow(
          'Level',
          classification.resolvedAtLevel
            ? `Level ${classification.resolvedAtLevel}`
            : '—',
          'muted'
        ),
        this.buildConfidenceRow(classification.confidence, confidenceColor),
      ])
    );

    // Reasons
    if (classification.reasons.length > 0) {
      panel.appendChild(this.buildDivider());
      panel.appendChild(this.buildReasonsSection(classification));
    }

    panel.appendChild(this.buildDivider());

    // Decision section
    panel.appendChild(
      this.buildSection('Decision', [
        this.buildRow('Action', decision.action.toUpperCase(), this.getActionColor(decision.action)),
        this.buildRow(
          'Value',
          decision.fieldMatch.matchedValue ?? '(no match)',
          decision.fieldMatch.matchedValue ? 'success' : 'muted'
        ),
      ])
    );

    panel.appendChild(this.buildDivider());

    // Safety section
    panel.appendChild(
      this.buildSafetySection(learnDecision.allowed, autofillDecision.allowed, syncDecision.allowed)
    );

    wrapper.appendChild(panel);
    return wrapper;
  }

  // ─── Section Builders ─────────────────────────────────────────────────────

  private buildHeader(descriptor: FieldDescriptor): HTMLDivElement {
    const header = document.createElement('div');
    header.className = 'fm-debug-header';

    const badge = document.createElement('span');
    badge.className = 'fm-debug-badge';
    badge.textContent = '⚡ FormMemory Debug';

    const close = document.createElement('button');
    close.className = 'fm-debug-close';
    close.textContent = '×';
    close.title = 'Close debug overlay for this field';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      const entry = this.overlays.get(descriptor.id);
      if (entry) {
        this.removeOverlay(entry);
        this.overlays.delete(descriptor.id);
      }
    });

    header.appendChild(badge);
    header.appendChild(close);
    return header;
  }

  private buildSection(title: string, rows: HTMLElement[]): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'fm-debug-section';

    const titleEl = document.createElement('div');
    titleEl.className = 'fm-debug-section-title';
    titleEl.textContent = title;
    section.appendChild(titleEl);

    rows.forEach((row) => section.appendChild(row));
    return section;
  }

  private buildRow(
    key: string,
    value: string,
    valueClass: string = ''
  ): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'fm-debug-row';

    const keyEl = document.createElement('span');
    keyEl.className = 'fm-debug-key';
    keyEl.textContent = key;

    const valueEl = document.createElement('span');
    valueEl.className = `fm-debug-value ${valueClass}`.trim();
    valueEl.textContent = value;

    row.appendChild(keyEl);
    row.appendChild(valueEl);
    return row;
  }

  private buildConfidenceRow(confidence: number, color: string): HTMLDivElement {
    const row = document.createElement('div');
    row.className = 'fm-debug-row';

    const keyEl = document.createElement('span');
    keyEl.className = 'fm-debug-key';
    keyEl.textContent = 'Confidence';

    const barWrapper = document.createElement('div');
    barWrapper.className = 'fm-confidence-bar';
    barWrapper.style.flex = '1';

    const track = document.createElement('div');
    track.className = 'fm-confidence-track';

    const fill = document.createElement('div');
    fill.className = 'fm-confidence-fill';
    fill.style.width = `${Math.round(confidence * 100)}%`;
    fill.style.backgroundColor = color;

    const text = document.createElement('span');
    text.className = 'fm-confidence-text';
    text.style.color = color;
    text.textContent = `${Math.round(confidence * 100)}%`;

    track.appendChild(fill);
    barWrapper.appendChild(track);
    barWrapper.appendChild(text);

    row.appendChild(keyEl);
    row.appendChild(barWrapper);
    return row;
  }

  private buildReasonsSection(classification: FieldClassification): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'fm-debug-section';

    const titleEl = document.createElement('div');
    titleEl.className = 'fm-debug-section-title';
    titleEl.textContent = 'Reasons';
    section.appendChild(titleEl);

    const list = document.createElement('ul');
    list.className = 'fm-reasons-list';

    const topReasons = classification.reasons.slice(0, 4);
    topReasons.forEach((reason) => {
      const li = document.createElement('li');
      li.className = 'fm-reason-item';
      li.textContent = reason.description;
      list.appendChild(li);
    });

    if (classification.reasons.length > 4) {
      const li = document.createElement('li');
      li.className = 'fm-reason-item';
      li.style.color = 'rgba(226, 224, 255, 0.3)';
      li.textContent = `+${classification.reasons.length - 4} more`;
      list.appendChild(li);
    }

    section.appendChild(list);
    return section;
  }

  private buildSafetySection(
    learnAllowed: boolean,
    autofillAllowed: boolean,
    syncAllowed: boolean
  ): HTMLDivElement {
    const section = document.createElement('div');
    section.className = 'fm-debug-section';

    const titleEl = document.createElement('div');
    titleEl.className = 'fm-debug-section-title';
    titleEl.textContent = 'Safety Gates';
    section.appendChild(titleEl);

    const gates: Array<{ label: string; allowed: boolean }> = [
      { label: 'shouldLearn', allowed: learnAllowed },
      { label: 'shouldAutofill', allowed: autofillAllowed },
      { label: 'shouldSync', allowed: syncAllowed },
    ];

    gates.forEach(({ label, allowed }) => {
      const row = document.createElement('div');
      row.className = 'fm-safety-row';

      const keyEl = document.createElement('span');
      keyEl.className = 'fm-safety-key';
      keyEl.textContent = label;

      const iconEl = document.createElement('span');
      iconEl.className = `fm-safety-icon ${allowed ? 'allowed' : 'blocked'}`;
      iconEl.textContent = allowed ? '✓ allowed' : '✗ blocked';

      row.appendChild(keyEl);
      row.appendChild(iconEl);
      section.appendChild(row);
    });

    return section;
  }

  private buildDivider(): HTMLDivElement {
    const div = document.createElement('div');
    div.className = 'fm-divider';
    return div;
  }

  // ─── Positioning ──────────────────────────────────────────────────────────

  private positionWrapper(wrapper: HTMLDivElement, element: Element): void {
    const rect = element.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;

    const absTop = rect.top + scrollY;
    const absLeft = rect.left + scrollX;
    const absRight = rect.right + scrollX;

    // Position to the right of the field, or left if no room
    const panelWidth = 244;
    const viewportWidth = window.innerWidth;
    const spaceRight = viewportWidth - rect.right;

    let left: number;
    if (spaceRight >= panelWidth + 8) {
      // Right of the field
      left = absRight + 6;
    } else {
      // Left of the field
      left = absLeft - panelWidth - 6;
    }

    wrapper.style.top = `${absTop}px`;
    wrapper.style.left = `${left}px`;
  }

  private setupPositionTracking(): void {
    this.teardownPositionTracking();

    // Reposition on scroll
    this.scrollHandler = () => this.repositionAll();
    window.addEventListener('scroll', this.scrollHandler, { passive: true });

    // Reposition when elements resize
    this.resizeObserver = new ResizeObserver(() => this.repositionAll());
    document.querySelectorAll('input, textarea, select').forEach((el) => {
      this.resizeObserver?.observe(el);
    });
  }

  private teardownPositionTracking(): void {
    if (this.scrollHandler) {
      window.removeEventListener('scroll', this.scrollHandler);
      this.scrollHandler = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  private repositionAll(): void {
    for (const [fieldId, entry] of this.overlays) {
      // Find the field descriptor from the overlay's data attribute
      const fieldEl = document.querySelector(`[data-fm-debug="${fieldId}"]`);
      if (!fieldEl) continue;

      // Find the actual form field element — we stored the selector in the shadow DOM
      // Instead, we query all inputs and try to match by position
      // Simpler: store selector on wrapper dataset
      const selector = entry.wrapper.dataset['selector'];
      if (!selector) continue;

      try {
        const element = document.querySelector(selector);
        if (element) {
          this.positionWrapper(entry.wrapper, element);
        }
      } catch {
        // Invalid selector — skip
      }
    }
  }

  // ─── DOM Helpers ──────────────────────────────────────────────────────────

  private findElement(descriptor: FieldDescriptor): Element | null {
    try {
      const el = document.querySelector(descriptor.selector);
      if (el) return el;
    } catch {
      // Bad selector
    }
    return null;
  }

  private getInsertionTarget(element: Element): Element {
    // Insert after the element's parent label if possible,
    // otherwise insert after the element itself
    return element;
  }

  // ─── Color Helpers ────────────────────────────────────────────────────────

  private getConfidenceColor(confidence: number): string {
    if (confidence >= 0.9) return '#34d399';  // green
    if (confidence >= 0.7) return '#9b8afb';  // brand purple
    if (confidence >= 0.6) return '#fbbf24';  // amber
    return '#f87171';                          // red
  }

  private getActionColor(
    action: 'autofill' | 'suggest' | 'ask' | 'skip'
  ): string {
    switch (action) {
      case 'autofill': return 'success';
      case 'suggest':  return 'brand';
      case 'ask':      return 'warning';
      case 'skip':     return 'muted';
    }
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────────

export const debugOverlayManager = new DebugOverlayManager();
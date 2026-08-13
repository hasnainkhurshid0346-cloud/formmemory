/**
 * BatchLearningPrompt
 *
 * Injects a beautiful modal into the page showing all pending learning
 * entries in one consolidated view.
 *
 * User actions:
 *   - Check/uncheck fields to include/exclude
 *   - Edit values inline
 *   - Save all in one action
 *   - Not now — dismisses session-only, shows undo toast
 *   - Never save these — permanent rejection (records in RejectionMemory)
 *
 * v2: Undo toast + smarter dismiss semantics.
 */

import type { BatchLearningEntry } from './BatchLearningQueue';
import { batchLearningQueue } from './BatchLearningQueue';
import { rejectionMemory } from './RejectionMemory';
import { createLogger } from '../shared/logger';

const log = createLogger('Learning');

const UNDO_TOAST_DURATION_MS = 6000;

interface BatchLearningPromptOptions {
  onSaveAll: (entries: BatchLearningEntry[]) => Promise<void>;
  onDismiss: () => void;
  /**
   * Called when user dismisses (Not now, Never save, or toast auto-close).
   * Content script uses this to mute the trigger detector for this session.
   */
  onSessionDismiss: () => void;
}

export class BatchLearningPrompt {
  private root: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private opts: BatchLearningPromptOptions;
  private editingId: string | null = null;
  private undoToastTimer: number | null = null;

  constructor(opts: BatchLearningPromptOptions) {
    this.opts = opts;
  }

  show(): void {
    // Cancel any pending undo toast — new session starting
    this.clearUndoToast();

    if (this.root) {
      this.renderModal();
      return;
    }

    this.root = document.createElement('div');
    this.root.id = 'fyllo-batch-learning-prompt';
    this.root.style.cssText = `
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      pointer-events: none;
    `;

    this.shadow = this.root.attachShadow({ mode: 'closed' });
    this.injectStyles();
    document.body.appendChild(this.root);

    this.renderModal();
  }

  hide(): void {
    if (this.root) {
      this.root.remove();
      this.root = null;
      this.shadow = null;
    }
  }

  isVisible(): boolean {
    return this.root !== null;
  }

  // ─── Styles ────────────────────────────────────────────────────────────

  private injectStyles(): void {
    if (!this.shadow) return;

    const style = document.createElement('style');
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

      * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Inter', -apple-system, sans-serif; }

      /* ── Backdrop + Modal ── */

      .backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 12, 30, 0.45);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: fadeIn 0.2s ease-out;
        pointer-events: auto;
      }

      .modal {
        width: 100%;
        max-width: 480px;
        max-height: 85vh;
        background: #ffffff;
        border-radius: 16px;
        box-shadow: 0 20px 60px -10px rgba(15, 12, 30, 0.35);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .header {
        padding: 20px 24px 16px;
        border-bottom: 1px solid #F1F5F9;
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }

      .header-icon {
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: linear-gradient(135deg, #7C3CFF, #5A30DB);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        box-shadow: 0 4px 12px -2px rgba(124, 60, 255, 0.4);
      }

      .header-icon svg { width: 20px; height: 20px; }

      .header-text { flex: 1; min-width: 0; }

      .header-title {
        font-size: 15px;
        font-weight: 700;
        color: #111827;
        letter-spacing: -0.01em;
        line-height: 1.3;
      }

      .header-subtitle {
        font-size: 12px;
        color: #6B7280;
        margin-top: 3px;
        line-height: 1.4;
      }

      .close-btn {
        width: 28px;
        height: 28px;
        background: none;
        border: none;
        border-radius: 6px;
        color: #9CA3AF;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .close-btn:hover {
        background: #F1F5F9;
        color: #111827;
      }

      /* ── Body ── */

      .body {
        flex: 1;
        overflow-y: auto;
        padding: 12px 16px;
      }

      .entry {
        display: flex;
        gap: 12px;
        padding: 12px;
        border-radius: 10px;
        transition: background 0.15s;
      }

      .entry:hover {
        background: #F8FAFC;
      }

      .entry.excluded {
        opacity: 0.5;
      }

      .checkbox {
        width: 18px;
        height: 18px;
        margin-top: 2px;
        flex-shrink: 0;
        accent-color: #7C3CFF;
        cursor: pointer;
      }

      .entry-content { flex: 1; min-width: 0; }

      .entry-label {
        font-size: 10px;
        font-weight: 600;
        color: #7C3CFF;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        margin-bottom: 4px;
      }

      .entry-value {
        font-size: 13.5px;
        font-weight: 500;
        color: #111827;
        line-height: 1.4;
        word-break: break-word;
      }

      .entry-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        opacity: 0;
        transition: opacity 0.15s;
      }

      .entry:hover .entry-actions { opacity: 1; }

      .icon-btn {
        width: 26px;
        height: 26px;
        border: none;
        background: none;
        border-radius: 6px;
        color: #9CA3AF;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .icon-btn:hover {
        background: #F1F5F9;
        color: #7C3CFF;
      }

      .icon-btn.danger:hover {
        background: #FEF2F2;
        color: #EF4444;
      }

      /* ── Edit form ── */

      .edit-form {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-top: 6px;
      }

      .edit-input {
        width: 100%;
        padding: 8px 10px;
        font-size: 13px;
        font-family: inherit;
        color: #111827;
        background: #ffffff;
        border: 1.5px solid #7C3CFF;
        border-radius: 8px;
        outline: none;
      }

      .edit-input.label {
        font-size: 11px;
        padding: 6px 10px;
      }

      .edit-input::placeholder {
        color: #B0B7BF;
      }

      .edit-actions {
        display: flex;
        gap: 6px;
        justify-content: flex-end;
      }

      .edit-btn {
        padding: 5px 10px;
        font-size: 11px;
        font-weight: 600;
        border-radius: 6px;
        border: none;
        cursor: pointer;
        font-family: inherit;
      }

      .edit-btn.save {
        background: #7C3CFF;
        color: #ffffff;
      }

      .edit-btn.save:hover {
        background: #6B2BF0;
      }

      .edit-btn.cancel {
        background: transparent;
        color: #6B7280;
      }

      /* ── Footer ── */

      .footer {
        padding: 16px 24px;
        border-top: 1px solid #F1F5F9;
        background: #FCFCFD;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .footer-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .privacy-note {
        font-size: 11px;
        color: #6B7280;
        display: flex;
        align-items: center;
        gap: 5px;
        flex: 1;
        min-width: 0;
      }

      .privacy-note svg {
        width: 12px;
        height: 12px;
        flex-shrink: 0;
        color: #7C3CFF;
      }

      .actions {
        display: flex;
        gap: 8px;
        flex-shrink: 0;
      }

      .btn {
        padding: 9px 16px;
        font-size: 13px;
        font-weight: 600;
        border-radius: 8px;
        border: none;
        cursor: pointer;
        font-family: inherit;
        transition: all 0.15s;
        letter-spacing: -0.005em;
      }

      .btn-secondary {
        background: #ffffff;
        color: #6B7280;
        border: 1px solid #E5E7EB;
      }

      .btn-secondary:hover {
        background: #F8FAFC;
        color: #111827;
      }

      .btn-primary {
        background: linear-gradient(180deg, #7C3CFF, #6B2BF0);
        color: #ffffff;
        box-shadow: 0 4px 12px -2px rgba(124, 60, 255, 0.35);
      }

      .btn-primary:hover:not(:disabled) {
        box-shadow: 0 6px 16px -2px rgba(124, 60, 255, 0.45);
        transform: translateY(-1px);
      }

      .btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .btn-primary.loading {
        opacity: 0.7;
        cursor: wait;
      }

      .never-save {
        font-size: 11px;
        color: #9CA3AF;
        background: none;
        border: none;
        cursor: pointer;
        padding: 4px 0;
        text-align: left;
        font-family: inherit;
        text-decoration: underline;
        text-underline-offset: 2px;
        align-self: flex-start;
      }

      .never-save:hover {
        color: #EF4444;
      }

      /* ── Undo Toast ── */

      .toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        background: #111827;
        color: #ffffff;
        padding: 12px 16px 12px 20px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        gap: 14px;
        box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.4);
        pointer-events: auto;
        animation: toastIn 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        font-size: 13px;
        min-width: 280px;
      }

      .toast-message {
        flex: 1;
        font-weight: 500;
        letter-spacing: -0.005em;
      }

      .toast-count {
        color: #9CA3AF;
        font-size: 12px;
        margin-left: 4px;
      }

      .toast-undo {
        background: transparent;
        color: #B79BFF;
        border: none;
        cursor: pointer;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        padding: 4px 8px;
        border-radius: 6px;
        letter-spacing: -0.005em;
      }

      .toast-undo:hover {
        background: rgba(183, 155, 255, 0.15);
        color: #D5C2FF;
      }

      .toast-close {
        background: none;
        border: none;
        color: #6B7280;
        cursor: pointer;
        padding: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 4px;
      }

      .toast-close:hover {
        color: #ffffff;
      }

      /* ── Animations ── */

      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes slideUp {
        from { opacity: 0; transform: translateY(20px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes toastIn {
        from { opacity: 0; transform: translate(-50%, 20px); }
        to { opacity: 1; transform: translate(-50%, 0); }
      }
    `;

    this.shadow.appendChild(style);
  }

  // ─── Modal Rendering ──────────────────────────────────────────────────

  private renderModal(): void {
    if (!this.shadow) return;

    const styleTag = this.shadow.querySelector('style');
    this.shadow.innerHTML = '';
    if (styleTag) this.shadow.appendChild(styleTag);

    const entries = batchLearningQueue.getAll();
    if (entries.length === 0) {
      this.hide();
      this.opts.onDismiss();
      return;
    }

    const includedCount = entries.filter((e) => e.included).length;

    const backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.handleNotNow();
    });

    const modal = document.createElement('div');
    modal.className = 'modal';

    modal.appendChild(this.buildHeader(entries.length));
    modal.appendChild(this.buildBody(entries));
    modal.appendChild(this.buildFooter(includedCount));

    backdrop.appendChild(modal);
    this.shadow.appendChild(backdrop);
  }

  private buildHeader(total: number): HTMLElement {
    const header = document.createElement('div');
    header.className = 'header';

    header.innerHTML = `
      <div class="header-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3l1.9 5.8L20 10l-4.5 3.6L17 20l-5-3-5 3 1.5-6.4L4 10l6.1-1.2L12 3z"/>
        </svg>
      </div>
      <div class="header-text">
        <div class="header-title">${total} new value${total === 1 ? '' : 's'} ready to save</div>
        <div class="header-subtitle">Fyllo detected new information. Review and save what you want to remember.</div>
      </div>
      <button class="close-btn" id="fyllo-close-btn" aria-label="Close">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;

    header.querySelector('#fyllo-close-btn')?.addEventListener('click', () => this.handleNotNow());
    return header;
  }

  private buildBody(entries: BatchLearningEntry[]): HTMLElement {
    const body = document.createElement('div');
    body.className = 'body';

    for (const entry of entries) {
      body.appendChild(this.buildEntry(entry));
    }

    return body;
  }

  private buildEntry(entry: BatchLearningEntry): HTMLElement {
    const div = document.createElement('div');
    div.className = `entry ${entry.included ? '' : 'excluded'}`;

    if (this.editingId === entry.id) {
      div.innerHTML = `
        <input type="checkbox" class="checkbox" ${entry.included ? 'checked' : ''} disabled />
        <div class="entry-content">
          <div class="entry-label">${escapeHtml(entry.fieldLabel)}</div>
          <div class="edit-form">
            <input type="text" class="edit-input" id="fyllo-edit-value" value="${escapeHtml(entry.value)}" placeholder="Value" />
            <input type="text" class="edit-input label" id="fyllo-edit-label" value="${escapeHtml(entry.label ?? '')}" placeholder="Label (e.g., Personal, Work) — optional" />
            <div class="edit-actions">
              <button class="edit-btn cancel" id="fyllo-edit-cancel">Cancel</button>
              <button class="edit-btn save" id="fyllo-edit-save">Save</button>
            </div>
          </div>
        </div>
      `;

      const valueInput = div.querySelector<HTMLInputElement>('#fyllo-edit-value');
      const labelInput = div.querySelector<HTMLInputElement>('#fyllo-edit-label');

      div.querySelector('#fyllo-edit-save')?.addEventListener('click', () => {
        const newValue = valueInput?.value.trim() ?? entry.value;
        const newLabel = labelInput?.value.trim() ?? '';
        batchLearningQueue.updateValue(entry.id, newValue, newLabel || null);
        this.editingId = null;
        this.renderModal();
      });

      div.querySelector('#fyllo-edit-cancel')?.addEventListener('click', () => {
        this.editingId = null;
        this.renderModal();
      });

      queueMicrotask(() => valueInput?.focus());
    } else {
      div.innerHTML = `
        <input type="checkbox" class="checkbox" ${entry.included ? 'checked' : ''} data-entry-id="${entry.id}" />
        <div class="entry-content">
          <div class="entry-label">
            ${escapeHtml(entry.fieldLabel)}
            ${entry.label ? `<span style="color: #6B7280; margin-left: 6px; font-weight: 500;">· ${escapeHtml(entry.label)}</span>` : ''}
          </div>
          <div class="entry-value">${escapeHtml(entry.value)}</div>
        </div>
        <div class="entry-actions">
          <button class="icon-btn" data-edit-id="${entry.id}" aria-label="Edit">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
            </svg>
          </button>
          <button class="icon-btn danger" data-delete-id="${entry.id}" aria-label="Remove">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      `;

      div.querySelector<HTMLInputElement>('.checkbox')?.addEventListener('change', (e) => {
        const target = e.target as HTMLInputElement;
        batchLearningQueue.toggleIncluded(entry.id, target.checked);
        this.renderModal();
      });

      div.querySelector(`[data-edit-id="${entry.id}"]`)?.addEventListener('click', () => {
        this.editingId = entry.id;
        this.renderModal();
      });

      div.querySelector(`[data-delete-id="${entry.id}"]`)?.addEventListener('click', () => {
        batchLearningQueue.remove(entry.id);
        if (batchLearningQueue.isEmpty()) {
          this.hide();
          this.opts.onDismiss();
        } else {
          this.renderModal();
        }
      });
    }

    return div;
  }

  private buildFooter(includedCount: number): HTMLElement {
    const footer = document.createElement('div');
    footer.className = 'footer';

    footer.innerHTML = `
      <div class="footer-top">
        <div class="privacy-note">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          Stored securely on your device
        </div>
        <div class="actions">
          <button class="btn btn-secondary" id="fyllo-btn-notnow">Not now</button>
          <button class="btn btn-primary" id="fyllo-btn-save" ${includedCount === 0 ? 'disabled' : ''}>
            Save ${includedCount} field${includedCount === 1 ? '' : 's'}
          </button>
        </div>
      </div>
      <button class="never-save" id="fyllo-btn-never">
        Don't ask again for these values on this site
      </button>
    `;

    footer.querySelector('#fyllo-btn-notnow')?.addEventListener('click', () => this.handleNotNow());
    footer.querySelector('#fyllo-btn-save')?.addEventListener('click', () => this.handleSaveAll());
    footer.querySelector('#fyllo-btn-never')?.addEventListener('click', () => this.handleNeverSave());

    return footer;
  }

  // ─── Undo Toast ───────────────────────────────────────────────────────

  private renderUndoToast(): void {
    if (!this.shadow) return;

    const styleTag = this.shadow.querySelector('style');
    this.shadow.innerHTML = '';
    if (styleTag) this.shadow.appendChild(styleTag);

    const count = batchLearningQueue.dismissedCount();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <div class="toast-message">
        Dismissed ${count} value${count === 1 ? '' : 's'}
        <span class="toast-count">— will not be saved</span>
      </div>
      <button class="toast-undo" id="fyllo-toast-undo">Undo</button>
      <button class="toast-close" id="fyllo-toast-close" aria-label="Close">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
      </button>
    `;

    this.shadow.appendChild(toast);

    toast.querySelector('#fyllo-toast-undo')?.addEventListener('click', () => {
      this.handleUndo();
    });

   toast.querySelector('#fyllo-toast-close')?.addEventListener('click', () => {
  this.clearUndoToast();
  batchLearningQueue.clear();
  this.hide();
  this.opts.onSessionDismiss();  // ← ADD
  this.opts.onDismiss();
});

    // Auto-hide after timeout
    this.undoToastTimer = window.setTimeout(() => {
  this.clearUndoToast();
  batchLearningQueue.clear();
  this.hide();
  this.opts.onSessionDismiss();  // Mute trigger for the rest of this session
  this.opts.onDismiss();
}, UNDO_TOAST_DURATION_MS);
  }

  private clearUndoToast(): void {
    if (this.undoToastTimer !== null) {
      window.clearTimeout(this.undoToastTimer);
      this.undoToastTimer = null;
    }
  }

  // ─── Action Handlers ──────────────────────────────────────────────────

  private handleNotNow(): void {
    log.info('User clicked Not now — showing undo toast');
    batchLearningQueue.dismissAll();
    this.renderUndoToast();
  }

  private async handleNeverSave(): Promise<void> {
  log.info('User clicked Never save — recording rejections');
  const entries = batchLearningQueue.getAll();

  for (const entry of entries) {
    try {
      await rejectionMemory.record({
        domain: entry.descriptor.domain,
        value: entry.value,
        canonicalField: entry.canonicalField,
      });
    } catch (err) {
      log.warn('Failed to record rejection:', err);
    }
  }

  batchLearningQueue.clear();
  this.hide();
  this.opts.onSessionDismiss();  // ← ADD THIS
  this.opts.onDismiss();
}

  private handleUndo(): void {
    log.info('User clicked Undo — restoring dismissed entries');
    this.clearUndoToast();
    const restored = batchLearningQueue.restoreLastDismissed();
    if (restored) {
      this.renderModal();
    } else {
      this.hide();
      this.opts.onDismiss();
    }
  }

  private async handleSaveAll(): Promise<void> {
    if (!this.shadow) return;

    const saveBtn = this.shadow.querySelector<HTMLButtonElement>('#fyllo-btn-save');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('loading');
      saveBtn.textContent = 'Saving…';
    }

    const included = batchLearningQueue.getIncluded();

    try {
      await this.opts.onSaveAll(included);
      batchLearningQueue.clear();
      this.hide();
    } catch (error) {
      log.warn('Batch save failed:', error);
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('loading');
        saveBtn.textContent = `Save ${included.length} field${included.length === 1 ? '' : 's'}`;
      }
    }
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
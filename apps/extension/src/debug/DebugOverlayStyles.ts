/**
 * DebugOverlayStyles
 *
 * CSS for the debug overlay, injected into a Shadow DOM root
 * so it cannot interfere with the host page's styles.
 *
 * Uses the same design language as the popup but adapted
 * for injection into arbitrary webpages.
 */

export const DEBUG_OVERLAY_CSS = `
  :host {
    all: initial;
    position: absolute;
    z-index: 2147483647;
    pointer-events: none;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }

  .fm-debug-panel {
    pointer-events: auto;
    background: rgba(15, 10, 30, 0.96);
    border: 1px solid rgba(122, 90, 248, 0.4);
    border-radius: 8px;
    padding: 10px 12px;
    width: 240px;
    box-shadow:
      0 4px 24px rgba(0, 0, 0, 0.5),
      0 0 0 1px rgba(122, 90, 248, 0.15);
    backdrop-filter: blur(8px);
    font-size: 11px;
    line-height: 1.4;
    color: #e2e0ff;
  }

  .fm-debug-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(122, 90, 248, 0.25);
  }

  .fm-debug-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #7a5af8;
    background: rgba(122, 90, 248, 0.15);
    border: 1px solid rgba(122, 90, 248, 0.3);
    border-radius: 4px;
    padding: 2px 6px;
  }

  .fm-debug-close {
    width: 16px;
    height: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
    background: none;
    border: none;
    color: rgba(226, 224, 255, 0.4);
    cursor: pointer;
    font-size: 12px;
    line-height: 1;
    padding: 0;
    pointer-events: auto;
  }

  .fm-debug-close:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #e2e0ff;
  }

  .fm-debug-section {
    margin-bottom: 8px;
  }

  .fm-debug-section:last-child {
    margin-bottom: 0;
  }

  .fm-debug-section-title {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: rgba(226, 224, 255, 0.4);
    margin-bottom: 4px;
  }

  .fm-debug-row {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-bottom: 3px;
  }

  .fm-debug-row:last-child {
    margin-bottom: 0;
  }

  .fm-debug-key {
    font-size: 10px;
    color: rgba(226, 224, 255, 0.45);
    font-weight: 500;
    min-width: 68px;
    flex-shrink: 0;
  }

  .fm-debug-value {
    font-size: 10px;
    color: #e2e0ff;
    font-weight: 500;
    word-break: break-all;
    line-height: 1.3;
  }

  .fm-debug-value.brand {
    color: #9b8afb;
  }

  .fm-debug-value.success {
    color: #34d399;
  }

  .fm-debug-value.warning {
    color: #fbbf24;
  }

  .fm-debug-value.danger {
    color: #f87171;
  }

  .fm-debug-value.muted {
    color: rgba(226, 224, 255, 0.35);
  }

  .fm-confidence-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 2px;
  }

  .fm-confidence-track {
    flex: 1;
    height: 3px;
    background: rgba(255, 255, 255, 0.08);
    border-radius: 99px;
    overflow: hidden;
  }

  .fm-confidence-fill {
    height: 100%;
    border-radius: 99px;
    transition: width 0.2s ease;
  }

  .fm-confidence-text {
    font-size: 10px;
    font-weight: 700;
    min-width: 28px;
    text-align: right;
  }

  .fm-reasons-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .fm-reason-item {
    font-size: 10px;
    color: rgba(226, 224, 255, 0.6);
    line-height: 1.4;
    padding-left: 10px;
    position: relative;
  }

  .fm-reason-item::before {
    content: '·';
    position: absolute;
    left: 2px;
    color: #7a5af8;
  }

  .fm-safety-row {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 3px;
  }

  .fm-safety-key {
    font-size: 10px;
    color: rgba(226, 224, 255, 0.45);
    min-width: 84px;
    flex-shrink: 0;
  }

  .fm-safety-icon {
    font-size: 10px;
    font-weight: 700;
  }

  .fm-safety-icon.allowed {
    color: #34d399;
  }

  .fm-safety-icon.blocked {
    color: #f87171;
  }

  .fm-divider {
    height: 1px;
    background: rgba(122, 90, 248, 0.15);
    margin: 8px 0;
  }

  /* The highlight ring around the field */
  .fm-field-highlight {
    position: absolute;
    inset: -2px;
    border-radius: 6px;
    border: 2px solid rgba(122, 90, 248, 0.6);
    pointer-events: none;
    box-shadow:
      0 0 0 3px rgba(122, 90, 248, 0.12),
      inset 0 0 0 1px rgba(122, 90, 248, 0.08);
    animation: fm-pulse-ring 2s ease-in-out infinite;
  }

  .fm-field-highlight.sensitive {
    border-color: rgba(248, 113, 113, 0.6);
    box-shadow:
      0 0 0 3px rgba(248, 113, 113, 0.12),
      inset 0 0 0 1px rgba(248, 113, 113, 0.08);
  }

  .fm-field-highlight.unknown {
    border-color: rgba(156, 163, 175, 0.5);
    box-shadow:
      0 0 0 3px rgba(156, 163, 175, 0.1),
      inset 0 0 0 1px rgba(156, 163, 175, 0.06);
  }

  @keyframes fm-pulse-ring {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.6; }
  }
`;
/**
 * FillHighlighter
 *
 * WHAT: A brief visual glow effect on filled elements.
 * WHY:  When the user clicks Fill Form and several fields silently
 *       populate, they will not trust it. A subtle animation on each
 *       filled field makes the change visible and reassures the user
 *       that the extension actually did the work.
 * HOW:  We inject a single <style> tag with our CSS animation and toggle
 *       a class on each element for the animation duration.
 *
 * NON-INVASIVE DESIGN:
 * - The class name is prefixed to avoid conflicts with page CSS.
 * - The animation uses box-shadow, not outline or border, so no layout shift.
 * - The style rule uses !important sparingly and only for the shadow, so
 *   we do not overwrite the page's own styling of the element.
 */

const STYLE_ELEMENT_ID = 'formmemory-fill-highlight-style';
const HIGHLIGHT_CLASS = 'formmemory-fill-highlight';
const HIGHLIGHT_DURATION_MS = 900;

const HIGHLIGHT_CSS = `
@keyframes formmemory-fill-glow {
  0%   { box-shadow: 0 0 0 0 rgba(122, 90, 248, 0.55), 0 0 0 0 rgba(122, 90, 248, 0.35); }
  30%  { box-shadow: 0 0 0 4px rgba(122, 90, 248, 0.40), 0 0 12px 2px rgba(122, 90, 248, 0.30); }
  100% { box-shadow: 0 0 0 0 rgba(122, 90, 248, 0.00), 0 0 0 0 rgba(122, 90, 248, 0.00); }
}

.${HIGHLIGHT_CLASS} {
  animation: formmemory-fill-glow 900ms cubic-bezier(0.16, 1, 0.3, 1) !important;
  border-radius: 6px !important;
}
`;

// ─── State ───────────────────────────────────────────────────────────────────

let styleInjected = false;

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Trigger the glow effect on an element for the highlight duration.
 * Idempotent — multiple calls on the same element restart the animation.
 */
export function highlightFilledElement(element: Element): void {
  ensureStyleInjected();

  // Remove first so re-applying restarts the animation
  element.classList.remove(HIGHLIGHT_CLASS);
  // Force a reflow so the browser registers the removal before re-adding
  void (element as HTMLElement).offsetWidth;
  element.classList.add(HIGHLIGHT_CLASS);

  window.setTimeout(() => {
    element.classList.remove(HIGHLIGHT_CLASS);
  }, HIGHLIGHT_DURATION_MS);
}

// ─── Internal ────────────────────────────────────────────────────────────────

function ensureStyleInjected(): void {
  if (styleInjected) return;

  // Guard against the style being present from a previous injection
  const existing = document.getElementById(STYLE_ELEMENT_ID);
  if (existing) {
    styleInjected = true;
    return;
  }

  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  style.textContent = HIGHLIGHT_CSS;

  // Prefer document.head; fall back to document.documentElement
  (document.head ?? document.documentElement).appendChild(style);

  styleInjected = true;
}
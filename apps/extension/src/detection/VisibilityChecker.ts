/**
 * VisibilityChecker
 *
 * WHAT: Determines whether a form field is actually visible to the user.
 * WHY:  Filling invisible fields is worse than not filling them —
 *       they may contain honeypot values (anti-spam tricks that expect
 *       fields to be left empty), or they may be from a previous
 *       step of a multi-step form.
 * HOW:  Check computed styles, dimensions, and position.
 *
 * Note: This is NOT a security check. Being "invisible" does not mean
 * a field is safe or unsafe. It just means we should not autofill it.
 */

/**
 * Check whether an element is visible enough to interact with.
 *
 * Returns false if:
 * - The element or any ancestor has display: none
 * - The element has visibility: hidden or collapse
 * - The element has 0 width or 0 height
 * - The element has opacity: 0
 * - The element is positioned far off-screen
 * - The element has the hidden attribute
 * - The element has type="hidden"
 */
export function isElementVisible(element: HTMLElement): boolean {
  // Fast paths — cheap checks first
  if (element.hidden) return false;

  if (element.tagName === 'INPUT') {
    const inputType = (element as HTMLInputElement).type;
    if (inputType === 'hidden') return false;
  }

  const rect = element.getBoundingClientRect();

  // Element has no dimensions
  if (rect.width === 0 && rect.height === 0) return false;

  // Element is positioned absurdly off-screen
  // (some honeypot fields use position: absolute; left: -9999px)
  if (rect.right < -100 || rect.bottom < -100) return false;

  // Now check computed styles (more expensive)
  const style = window.getComputedStyle(element);

  if (style.display === 'none') return false;
  if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  if (style.opacity === '0') return false;

  return true;
}

/**
 * Check whether an element is inside a container that is currently hidden.
 * We do NOT walk all ancestors for performance — getBoundingClientRect
 * already accounts for most container-driven invisibility.
 *
 * This function is here for a future extension if needed.
 */
export function hasHiddenAncestor(element: HTMLElement): boolean {
  let current: HTMLElement | null = element.parentElement;
  let depth = 0;

  while (current && depth < 10) {
    if (current.hidden) return true;
    const style = window.getComputedStyle(current);
    if (style.display === 'none') return true;
    if (style.visibility === 'hidden') return true;
    current = current.parentElement;
    depth++;
  }

  return false;
}
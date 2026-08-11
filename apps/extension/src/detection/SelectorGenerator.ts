/**
 * SelectorGenerator
 *
 * WHAT: Generates stable CSS selectors for DOM elements.
 * WHY:  We need to find the same element later — for autofill,
 *       for restoration, for updating suggestions.
 * HOW:  Prefer stable attributes (id, name, data-testid) over
 *       fragile ones (nth-child, generated class names).
 *
 * WHY NOT JUST STORE THE ELEMENT REFERENCE:
 * The element reference dies when the DOM re-renders (which React does
 * constantly). A CSS selector survives re-renders as long as the
 * underlying structure is similar.
 */

/**
 * Generate a CSS selector that uniquely identifies the given element.
 *
 * Priority order (most stable first):
 * 1. id attribute (if unique)
 * 2. name attribute (if unique among form fields)
 * 3. data-testid or data-test-id
 * 4. Full path with tag names and nth-child
 */
export function generateSelector(element: Element): string {
  // Priority 1: id
  if (element.id && isUniqueId(element.id)) {
    return `#${escapeSelector(element.id)}`;
  }

  // Priority 2: name attribute (common for form fields)
  const name = element.getAttribute('name');
  if (name && isUniqueByName(element, name)) {
    return `${element.tagName.toLowerCase()}[name="${escapeAttribute(name)}"]`;
  }

  // Priority 3: data-testid
  const testId = element.getAttribute('data-testid') ?? element.getAttribute('data-test-id');
  if (testId) {
    return `[data-testid="${escapeAttribute(testId)}"]`;
  }

  // Fallback: build a path selector
  return buildPathSelector(element);
}

// ─── Uniqueness Checks ────────────────────────────────────────────────────────

function isUniqueId(id: string): boolean {
  try {
    const found = document.querySelectorAll(`#${CSS.escape(id)}`);
    return found.length === 1;
  } catch {
    return false;
  }
}

function isUniqueByName(element: Element, name: string): boolean {
  try {
    const tag = element.tagName.toLowerCase();
    const found = document.querySelectorAll(`${tag}[name="${escapeAttribute(name)}"]`);
    return found.length === 1;
  } catch {
    return false;
  }
}

// ─── Path Selector Fallback ──────────────────────────────────────────────────

/**
 * Build a selector by walking up from the element,
 * adding parent tag names and nth-child positions.
 *
 * Example output: form > div:nth-child(2) > input:nth-child(1)
 */
function buildPathSelector(element: Element): string {
  const path: string[] = [];
  let current: Element | null = element;

  // Walk up until we hit an element with a stable identifier or reach body
  while (current && current !== document.body && current !== document.documentElement) {
    const parent: Element | null = current.parentElement;

    let selector = current.tagName.toLowerCase();

    if (current.id && isUniqueId(current.id)) {
      selector = `#${escapeSelector(current.id)}`;
      path.unshift(selector);
      break; // id is unique, no need to go further
    }

    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (sibling) => sibling.tagName === current!.tagName
      );

      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-of-type(${index})`;
      }
    }

    path.unshift(selector);
    current = parent;

    // Limit path depth to avoid absurdly long selectors
    if (path.length > 8) break;
  }

  return path.join(' > ');
}

// ─── Escaping ────────────────────────────────────────────────────────────────

/**
 * Escape special characters in an id or class name for use in a selector.
 * Uses CSS.escape() if available, otherwise a basic fallback.
 */
function escapeSelector(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/[!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~]/g, '\\$&');
}

/**
 * Escape a value for use inside an attribute selector's quotes.
 */
function escapeAttribute(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}
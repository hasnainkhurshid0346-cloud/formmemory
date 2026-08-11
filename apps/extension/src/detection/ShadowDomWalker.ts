/**
 * ShadowDomWalker
 *
 * WHAT: Recursively queries elements inside all shadow roots.
 * WHY:  Some websites (Google, YouTube, enterprise apps) put form
 *       fields inside web components with Shadow DOM. Standard
 *       document.querySelectorAll() cannot see them.
 * HOW:  Walk the DOM tree, entering every shadowRoot we find.
 *
 * LIMITATIONS:
 * - Closed shadow roots (created with mode: 'closed') are not
 *   accessible even to us. This is intentional browser security.
 * - Deep traversal is expensive on complex pages, so we cap depth.
 */

const MAX_SHADOW_DEPTH = 5;

/**
 * Find all elements matching the selector, including those
 * inside shadow roots (up to a reasonable depth).
 */
export function deepQuerySelectorAll(
  root: Document | ShadowRoot | Element,
  selector: string
): Element[] {
  const results: Element[] = [];
  walkAndCollect(root, selector, results, 0);
  return results;
}

function walkAndCollect(
  root: Document | ShadowRoot | Element,
  selector: string,
  results: Element[],
  depth: number
): void {
  if (depth > MAX_SHADOW_DEPTH) return;

  // Find matches in the current root
  try {
    const matches = root.querySelectorAll(selector);
    for (const match of Array.from(matches)) {
      if (!results.includes(match)) {
        results.push(match);
      }
    }
  } catch {
    // Invalid selector — skip
    return;
  }

  // Recurse into all shadow roots found within this root
  const allElements = root.querySelectorAll('*');
  for (const element of Array.from(allElements)) {
    if (element.shadowRoot) {
      walkAndCollect(element.shadowRoot, selector, results, depth + 1);
    }
  }
}
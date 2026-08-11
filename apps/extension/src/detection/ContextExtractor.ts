/**
 * ContextExtractor
 *
 * WHAT: Extracts text near a form field that provides context.
 * WHY:  Fields without proper labels often have surrounding text
 *       that hints at their purpose — headings, help text, error
 *       messages, fieldset legends.
 * HOW:  Walk the DOM in a bounded region around the field
 *       and collect meaningful text.
 */

/**
 * Get text nodes near a field that might provide context.
 * Returns an array of short, cleaned text strings.
 */
export function extractNearbyText(element: HTMLElement): string[] {
  const texts: string[] = [];

  // Look at parent's other children (siblings of the field)
  const parent = element.parentElement;
  if (parent) {
    for (const sibling of Array.from(parent.children)) {
      if (sibling === element) continue;
      if (isFormField(sibling)) continue;

      const text = getShortText(sibling);
      if (text) texts.push(text);
    }
  }

  return texts.slice(0, 5); // limit to 5 nearby text nodes
}

/**
 * Find the legend text of the nearest <fieldset> ancestor.
 * Fieldsets group related fields (e.g., "Address", "Contact Info").
 */
export function findParentSectionLabel(element: HTMLElement): string | null {
  let current: HTMLElement | null = element.parentElement;
  let depth = 0;

  while (current && depth < 8) {
    if (current.tagName === 'FIELDSET') {
      const legend = current.querySelector(':scope > legend');
      if (legend) {
        return getShortText(legend);
      }
    }

    // Also check for common section patterns (aria-labelledby on a group)
    if (current.getAttribute('role') === 'group' || current.getAttribute('role') === 'region') {
      const labelledBy = current.getAttribute('aria-labelledby');
      if (labelledBy) {
        try {
          const escapedId =
            typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(labelledBy) : labelledBy;
          const label = document.querySelector(`#${escapedId}`);
          if (label) return getShortText(label);
        } catch {
          // ignore
        }
      }
    }

    current = current.parentElement;
    depth++;
  }

  return null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isFormField(element: Element): boolean {
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON';
}

function getShortText(element: Element): string | null {
  const raw = element.textContent ?? '';
  const cleaned = raw.replace(/\s+/g, ' ').trim();

  // Skip empty or absurdly long text
  if (!cleaned) return null;
  if (cleaned.length > 200) return null;

  return cleaned;
}
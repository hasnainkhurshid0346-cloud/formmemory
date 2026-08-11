/**
 * LabelResolver
 *
 * WHAT: Finds the label text associated with a form field.
 * WHY:  The label is the most important signal for understanding
 *       what a field means. But labels can be associated in many
 *       different ways depending on how the HTML was written.
 * HOW:  Check each association strategy in order of reliability.
 *
 * Label association strategies (in order of preference):
 *   1. <label for="fieldId">Text</label>
 *   2. <label><input>Text</label>  (input nested in label)
 *   3. aria-labelledby="labelId"
 *   4. aria-label="Text"
 *   5. Placeholder as fallback
 *   6. Previous sibling text (heuristic)
 */

/**
 * Get the best label text for an element.
 * Returns null if no label can be found.
 */
export function resolveLabel(element: HTMLElement): string | null {
  // Strategy 1: <label for="id">
  const explicitLabel = findExplicitLabel(element);
  if (explicitLabel) return explicitLabel;

  // Strategy 2: input nested inside label
  const wrappingLabel = findWrappingLabel(element);
  if (wrappingLabel) return wrappingLabel;

  // Strategy 3: aria-labelledby (references another element by id)
  const ariaLabelledBy = resolveAriaLabelledBy(element);
  if (ariaLabelledBy) return ariaLabelledBy;

  // Strategy 4: aria-label (direct label attribute)
  const ariaLabel = element.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  // Strategy 5: previous sibling text (heuristic)
  const siblingText = findNearbyLabelText(element);
  if (siblingText) return siblingText;

  return null;
}

// ─── Strategy 1: Explicit label ──────────────────────────────────────────────

function findExplicitLabel(element: HTMLElement): string | null {
  if (!element.id) return null;

  try {
    // Escape id for use in selector
    const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(element.id) : element.id;
    const label = document.querySelector(`label[for="${escapedId}"]`);
    if (label) {
      return getCleanText(label);
    }
  } catch {
    // Invalid selector — fall through
  }

  return null;
}

// ─── Strategy 2: Wrapping label ──────────────────────────────────────────────

function findWrappingLabel(element: HTMLElement): string | null {
  let current: HTMLElement | null = element.parentElement;
  let depth = 0;

  while (current && depth < 4) {
    if (current.tagName === 'LABEL') {
      // Get the label's text, excluding the input's own value
      return extractLabelTextExcludingInputs(current);
    }
    current = current.parentElement;
    depth++;
  }

  return null;
}

/**
 * Extract text from a label, ignoring the values of nested inputs.
 * We want the label's own text, not "Remember me true".
 */
function extractLabelTextExcludingInputs(label: Element): string {
  const clone = label.cloneNode(true) as Element;

  // Remove all inputs, selects, textareas
  const formElements = clone.querySelectorAll('input, select, textarea');
  formElements.forEach((el) => el.remove());

  return getCleanText(clone);
}

// ─── Strategy 3: aria-labelledby ─────────────────────────────────────────────

function resolveAriaLabelledBy(element: HTMLElement): string | null {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (!labelledBy) return null;

  // aria-labelledby can reference multiple ids separated by whitespace
  const ids = labelledBy.trim().split(/\s+/);
  const texts: string[] = [];

  for (const id of ids) {
    try {
      const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
      const referenced = document.querySelector(`#${escapedId}`);
      if (referenced) {
        const text = getCleanText(referenced);
        if (text) texts.push(text);
      }
    } catch {
      // Skip invalid ids
    }
  }

  return texts.length > 0 ? texts.join(' ') : null;
}

// ─── Strategy 5: Nearby label text (heuristic) ───────────────────────────────

/**
 * Look at previous siblings and parent's previous siblings
 * for text that might act as a label.
 *
 * This is a last-resort heuristic for poorly structured HTML
 * where labels are just floating text next to inputs.
 */
function findNearbyLabelText(element: HTMLElement): string | null {
  // Check previous element sibling
  let previous = element.previousElementSibling;
  let attempts = 0;

  while (previous && attempts < 3) {
    // Skip empty containers and other form fields
    if (isFormField(previous)) {
      previous = previous.previousElementSibling;
      attempts++;
      continue;
    }

    const text = getCleanText(previous);
    if (text && text.length < 100 && text.length > 0) {
      // Short text near a field is likely a label
      return text;
    }

    previous = previous.previousElementSibling;
    attempts++;
  }

  return null;
}

function isFormField(element: Element): boolean {
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON';
}

// ─── Text Cleaning ────────────────────────────────────────────────────────────

/**
 * Get the text content of an element, cleaned of extra whitespace.
 * Also removes required-field markers like "*" from the end.
 */
function getCleanText(element: Element): string {
  const raw = element.textContent ?? '';
  return raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\*\s*$/, '') // trailing required marker
    .trim();
}
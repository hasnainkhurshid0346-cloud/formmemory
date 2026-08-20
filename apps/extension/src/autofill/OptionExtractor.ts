/**
 * OptionExtractor
 *
 * Extracts the available options from a form element.
 * Works for <select>, radio button groups, and checkbox groups.
 */

export interface FieldOption {
  value: string;       // The `value` attribute or text if no value
  label: string;       // Human-readable text (option text, label text)
  element: Element;    // The actual DOM element (for later selection)
}

/**
 * Extract options from a select element.
 */
export function extractSelectOptions(select: HTMLSelectElement): FieldOption[] {
  const options: FieldOption[] = [];

  for (let i = 0; i < select.options.length; i++) {
    const option = select.options[i]!;

    // Skip empty placeholder options like "-- Choose --"
    const value = option.value.trim();
    const label = option.text.trim();

    if (!value && !label) continue;

    options.push({
      value,
      label,
      element: option,
    });
  }

  return options;
}

/**
 * Extract options from a radio button group.
 * Finds all radios sharing the same `name` as the given radio.
 */
export function extractRadioOptions(radio: HTMLInputElement): FieldOption[] {
  if (!radio.name) return [];

  const doc = radio.ownerDocument;
  const radios = doc.querySelectorAll<HTMLInputElement>(
    `input[type="radio"][name="${CSS.escape(radio.name)}"]`
  );

  const options: FieldOption[] = [];

  radios.forEach((r) => {
    const value = r.value.trim();
    const label = findLabelForInput(r) ?? value;

    options.push({
      value,
      label,
      element: r,
    });
  });

  return options;
}

/**
 * Extract options from a checkbox group.
 * Groups checkboxes by shared `name`.
 */
export function extractCheckboxOptions(checkbox: HTMLInputElement): FieldOption[] {
  if (!checkbox.name) {
    // Standalone checkbox — return itself as the only "option"
    return [
      {
        value: checkbox.value || 'on',
        label: findLabelForInput(checkbox) ?? checkbox.value ?? '',
        element: checkbox,
      },
    ];
  }

  const doc = checkbox.ownerDocument;
  const checkboxes = doc.querySelectorAll<HTMLInputElement>(
    `input[type="checkbox"][name="${CSS.escape(checkbox.name)}"]`
  );

  const options: FieldOption[] = [];

  checkboxes.forEach((c) => {
    const value = c.value.trim() || 'on';
    const label = findLabelForInput(c) ?? value;

    options.push({
      value,
      label,
      element: c,
    });
  });

  return options;
}

/**
 * Find the visible label text for an input element.
 * Checks for wrapping label, associated label[for], and aria-label.
 */
function findLabelForInput(input: HTMLInputElement): string | null {
  // Strategy 1: aria-label
  const ariaLabel = input.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.trim();

  // Strategy 2: <label for="id">
  if (input.id) {
    const doc = input.ownerDocument;
    const label = doc.querySelector<HTMLLabelElement>(
      `label[for="${CSS.escape(input.id)}"]`
    );
    if (label?.textContent) return label.textContent.trim();
  }

  // Strategy 3: wrapping <label>
  const wrappingLabel = input.closest('label');
  if (wrappingLabel) {
    const clone = wrappingLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, textarea, select').forEach((el) => el.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }

  // Strategy 4: sibling text
  const parent = input.parentElement;
  if (parent) {
    const text = Array.from(parent.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
      .join(' ')
      .trim();
    if (text) return text;
  }

  return null;
}
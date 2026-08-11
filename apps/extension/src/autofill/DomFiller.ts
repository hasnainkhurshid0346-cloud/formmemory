/**
 * DomFiller
 *
 * WHAT: Programmatically writes values into form fields the correct way.
 * WHY:  Modern JS frameworks (React, Vue, Angular) override native DOM
 *       property setters to sync their internal state. If we naively
 *       assign to element.value, the framework does not know a change
 *       happened and will discard our value on the next render.
 * HOW:
 *   1. Use the NATIVE property setter (bypasses framework overrides).
 *   2. Dispatch the 'input' event (frameworks listen to this).
 *   3. Dispatch the 'change' event (form validation listens to this).
 *
 * SUPPORTED ELEMENT TYPES:
 *   - HTMLInputElement (text, email, tel, url, number, date, etc.)
 *   - HTMLTextAreaElement
 *   - HTMLSelectElement (matched by value or by option text)
 *
 * SPECIFICALLY NOT SUPPORTED (returned as failures):
 *   - file inputs (browser-enforced; extensions cannot set file inputs)
 *   - checkbox and radio (need boolean or selection semantics; Stage 15 work)
 *   - contenteditable divs (used rarely and inconsistently)
 */

// ─── Result Type ─────────────────────────────────────────────────────────────

export type FillOutcome =
  | { ok: true }
  | { ok: false; reason: FillFailureReason };

export type FillFailureReason =
  | 'element_not_found'
  | 'element_disabled'
  | 'element_readonly'
  | 'element_hidden'
  | 'unsupported_element_type'
  | 'unsupported_input_type'
  | 'no_matching_option'
  | 'exception_during_write';

// ─── Native Setter Cache ─────────────────────────────────────────────────────

/**
 * Cache the native property setters at module load time.
 * We resolve them once and reuse them for every fill operation.
 *
 * Note: These may be undefined in extremely unusual environments, so
 * we type them optionally and check at call time.
 */
const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  'value'
)?.set;

const nativeTextareaValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLTextAreaElement.prototype,
  'value'
)?.set;

const nativeSelectValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLSelectElement.prototype,
  'value'
)?.set;

// ─── Types That Cannot Be Autofilled ─────────────────────────────────────────

/**
 * Input types we never fill via this engine.
 * Some are technically writable but semantically wrong (submit, button).
 * Others require special handling that belongs elsewhere.
 */
const UNSUPPORTED_INPUT_TYPES = new Set([
  'submit',
  'button',
  'reset',
  'image',
  'file',
  'hidden',
  'checkbox',
  'radio',
  'color',
  'range',
]);

// ─── Main API ────────────────────────────────────────────────────────────────

/**
 * Write a value into a form field.
 * Returns a FillOutcome indicating success or a specific failure reason.
 *
 * @param element The DOM element to fill
 * @param value   The string value to write
 */
export function fillElement(element: Element | null, value: string): FillOutcome {
  if (!element) return { ok: false, reason: 'element_not_found' };

  // Guard against elements that are not writable
  const anyEl = element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  if ('disabled' in anyEl && anyEl.disabled) {
    return { ok: false, reason: 'element_disabled' };
  }
  if ('readOnly' in anyEl && anyEl.readOnly) {
    return { ok: false, reason: 'element_readonly' };
  }

  try {
    if (element instanceof HTMLTextAreaElement) {
      return fillTextarea(element, value);
    }

    if (element instanceof HTMLSelectElement) {
      return fillSelect(element, value);
    }

    if (element instanceof HTMLInputElement) {
      return fillInput(element, value);
    }

    return { ok: false, reason: 'unsupported_element_type' };
  } catch {
    return { ok: false, reason: 'exception_during_write' };
  }
}

// ─── Input Filling ───────────────────────────────────────────────────────────

function fillInput(input: HTMLInputElement, value: string): FillOutcome {
  const inputType = input.type.toLowerCase();

  if (UNSUPPORTED_INPUT_TYPES.has(inputType)) {
    return { ok: false, reason: 'unsupported_input_type' };
  }

  // Focus first — some frameworks activate their listeners only when focused
  try {
    input.focus({ preventScroll: true });
  } catch {
    // ignore — focus() can throw on some detached elements
  }

  // Use the native setter to bypass any framework value setter
  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(input, value);
  } else {
    input.value = value;
  }

  dispatchFillEvents(input);

  return { ok: true };
}

// ─── Textarea Filling ────────────────────────────────────────────────────────

function fillTextarea(textarea: HTMLTextAreaElement, value: string): FillOutcome {
  try {
    textarea.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  if (nativeTextareaValueSetter) {
    nativeTextareaValueSetter.call(textarea, value);
  } else {
    textarea.value = value;
  }

  dispatchFillEvents(textarea);
  return { ok: true };
}

// ─── Select Filling ──────────────────────────────────────────────────────────

/**
 * Selects are trickier because "value" refers to the underlying option value,
 * which may not match the visible text.
 *
 * We try three matching strategies in order:
 *   1. Exact value match
 *   2. Exact text match
 *   3. Case-insensitive text contains
 *
 * If none work, we return a specific failure so the caller can log it.
 */
function fillSelect(select: HTMLSelectElement, value: string): FillOutcome {
  const options = Array.from(select.options);
  const normalizedValue = value.trim().toLowerCase();

  // Strategy 1: value attribute exact match (case-insensitive)
  let match = options.find((o) => o.value.toLowerCase() === normalizedValue);

  // Strategy 2: option text exact match (case-insensitive)
  if (!match) {
    match = options.find((o) => o.text.trim().toLowerCase() === normalizedValue);
  }

  // Strategy 3: option text contains the value (case-insensitive)
  if (!match) {
    match = options.find((o) => o.text.toLowerCase().includes(normalizedValue));
  }

  if (!match) return { ok: false, reason: 'no_matching_option' };

  try {
    select.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  if (nativeSelectValueSetter) {
    nativeSelectValueSetter.call(select, match.value);
  } else {
    select.value = match.value;
  }

  dispatchFillEvents(select);
  return { ok: true };
}

// ─── Event Dispatch ──────────────────────────────────────────────────────────

/**
 * Dispatch the events that frameworks listen for.
 *
 * Order matters:
 *   1. 'input'  — fired by the browser during real typing.
 *                 React and Vue use this to update state.
 *   2. 'change' — fired when the field is committed (blur or Enter).
 *                 Form validation frameworks use this.
 *
 * We bubble both so parent form components with delegated listeners hear them.
 */
function dispatchFillEvents(element: Element): void {
  element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
  element.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
}
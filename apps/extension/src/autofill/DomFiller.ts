/**
 * DomFiller
 *
 * WHAT: Programmatically writes values into form fields the correct way.
 * WHY:  Modern JS frameworks (React, Vue, Angular) override native DOM
 *       property setters to sync their internal state. If we naively
 *       assign to element.value, the framework does not know a change
 *       happened and will discard our value on the next render.
 * HOW:
 *   1. Normalize the value for the specific input type (month, date, number…).
 *   2. Use the NATIVE property setter (bypasses framework overrides).
 *   3. Dispatch the 'input' event (frameworks listen to this).
 *   4. Dispatch the 'change' event (form validation listens to this).
 *
 * SUPPORTED ELEMENT TYPES:
 *   - HTMLInputElement (text, email, tel, url, number, date, month, etc.)
 *   - HTMLTextAreaElement
 *   - HTMLSelectElement (with intelligent option matching)
 *   - Radio button groups (checks the option matching user's value)
 *   - Checkboxes (boolean or group-select)
 *
 * NOT SUPPORTED:
 *   - file inputs (browser-enforced)
 *   - contenteditable divs (rare and inconsistent)
 *
 * ASYNC FLOW:
 *   fillElement() is synchronous and uses fast local matching.
 *   fillElementAsync() adds AI fallback for select/radio/checkbox when
 *   local matching fails and AI is enabled.
 */

import type { FieldOption } from './OptionExtractor';
import {
  extractSelectOptions,
  extractRadioOptions,
  extractCheckboxOptions,
} from './OptionExtractor';
import { matchOptionSync, matchOption } from './OptionMatcher';

// ─── Result Type ─────────────────────────────────────────────────────────────

export type FillOutcome =
  | { ok: true; strategy?: string }
  | { ok: false; reason: FillFailureReason };

export type FillFailureReason =
  | 'element_not_found'
  | 'element_disabled'
  | 'element_readonly'
  | 'element_hidden'
  | 'unsupported_element_type'
  | 'unsupported_input_type'
  | 'no_matching_option'
  | 'invalid_value_for_type'
  | 'exception_during_write';

// ─── Native Setter Cache ─────────────────────────────────────────────────────

const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  'value'
)?.set;

const nativeInputCheckedSetter = Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  'checked'
)?.set;

const nativeTextareaValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLTextAreaElement.prototype,
  'value'
)?.set;

const nativeSelectValueSetter = Object.getOwnPropertyDescriptor(
  window.HTMLSelectElement.prototype,
  'value'
)?.set;

// ─── Unsupported Input Types ─────────────────────────────────────────────────

const UNSUPPORTED_INPUT_TYPES = new Set([
  'submit',
  'button',
  'reset',
  'image',
  'file',
  'hidden',
  'color',
  'range',
]);

// ─── Value Formatting for Constrained Input Types ────────────────────────────

/**
 * Normalize a raw profile value so the browser accepts it for the given input type.
 *
 * - month  → YYYY-MM
 * - date   → YYYY-MM-DD
 * - datetime-local → YYYY-MM-DDTHH:mm
 * - number → digits / decimal only (best effort)
 * - tel / email / url / text → trimmed string
 */
export function formatValueForInput(
  input: HTMLInputElement,
  rawValue: string
): string | null {
  if (rawValue == null) return null;

  const value = String(rawValue).trim();
  if (!value) return null;

  const inputType = (input.type || 'text').toLowerCase();

  // ── month: must be YYYY-MM ───────────────────────────────────────────────
  if (inputType === 'month') {
    // Already YYYY-MM
    const yyyyMm = value.match(/^(\d{4})-(\d{1,2})$/);
    if (yyyyMm) {
      const month = yyyyMm[2]!.padStart(2, '0');
      if (Number(month) >= 1 && Number(month) <= 12) {
        return `${yyyyMm[1]}-${month}`;
      }
    }

    // YYYY-MM-DD or ISO datetime
    const iso = value.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2}|[T\s])/);
    if (iso) {
      const month = iso[2]!.padStart(2, '0');
      if (Number(month) >= 1 && Number(month) <= 12) {
        return `${iso[1]}-${month}`;
      }
    }

    // MM/YYYY or M/YYYY
    const slashMy = value.match(/^(\d{1,2})[\/\-.](\d{4})$/);
    if (slashMy) {
      const month = slashMy[1]!.padStart(2, '0');
      if (Number(month) >= 1 && Number(month) <= 12) {
        return `${slashMy[2]}-${month}`;
      }
    }

    // YYYY/MM or YYYY.MM
    const slashYm = value.match(/^(\d{4})[\/\-.](\d{1,2})$/);
    if (slashYm) {
      const month = slashYm[2]!.padStart(2, '0');
      if (Number(month) >= 1 && Number(month) <= 12) {
        return `${slashYm[1]}-${month}`;
      }
    }

    // "January 2023", "Jan 2023", "January, 2023"
    const monthName = value.match(
      /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*,?\s*(\d{4})$/i
    );
    if (monthName) {
      const map: Record<string, string> = {
        jan: '01',
        january: '01',
        feb: '02',
        february: '02',
        mar: '03',
        march: '03',
        apr: '04',
        april: '04',
        may: '05',
        jun: '06',
        june: '06',
        jul: '07',
        july: '07',
        aug: '08',
        august: '08',
        sep: '09',
        sept: '09',
        september: '09',
        oct: '10',
        october: '10',
        nov: '11',
        november: '11',
        dec: '12',
        december: '12',
      };
      const key = monthName[1]!.toLowerCase();
      const mm = map[key];
      if (mm) return `${monthName[2]}-${mm}`;
    }

    // "2023 January"
    const yearFirstName = value.match(
      /^(\d{4})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i
    );
    if (yearFirstName) {
      const map: Record<string, string> = {
        jan: '01',
        january: '01',
        feb: '02',
        february: '02',
        mar: '03',
        march: '03',
        apr: '04',
        april: '04',
        may: '05',
        jun: '06',
        june: '06',
        jul: '07',
        july: '07',
        aug: '08',
        august: '08',
        sep: '09',
        sept: '09',
        september: '09',
        oct: '10',
        october: '10',
        nov: '11',
        november: '11',
        dec: '12',
        december: '12',
      };
      const key = yearFirstName[2]!.toLowerCase();
      const mm = map[key];
      if (mm) return `${yearFirstName[1]}-${mm}`;
    }

    // Bare year → January of that year (best effort for Workday-style forms)
    const yearOnly = value.match(/^(\d{4})$/);
    if (yearOnly) {
      return `${yearOnly[1]}-01`;
    }

    return null;
  }

  // ── date: must be YYYY-MM-DD ─────────────────────────────────────────────
  if (inputType === 'date') {
    // Already YYYY-MM-DD
    const ymd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymd) {
      const mm = ymd[2]!.padStart(2, '0');
      const dd = ymd[3]!.padStart(2, '0');
      return `${ymd[1]}-${mm}-${dd}`;
    }

    // ISO datetime → date part
    const iso = value.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
    if (iso) return iso[1]!;

    // MM/DD/YYYY (US)
    const us = value.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (us) {
      const mm = us[1]!.padStart(2, '0');
      const dd = us[2]!.padStart(2, '0');
      return `${us[3]}-${mm}-${dd}`;
    }

    // DD/MM/YYYY (when day > 12, unambiguous European)
    const eu = value.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (eu && Number(eu[1]) > 12) {
      const dd = eu[1]!.padStart(2, '0');
      const mm = eu[2]!.padStart(2, '0');
      return `${eu[3]}-${mm}-${dd}`;
    }

    // YYYY-MM → first of month
    const ym = value.match(/^(\d{4})-(\d{1,2})$/);
    if (ym) {
      const mm = ym[2]!.padStart(2, '0');
      return `${ym[1]}-${mm}-01`;
    }

    return null;
  }

  // ── datetime-local: YYYY-MM-DDTHH:mm ─────────────────────────────────────
  if (inputType === 'datetime-local') {
    const full = value.match(
      /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{1,2}):(\d{2})(?::\d{2})?/
    );
    if (full) {
      const hh = full[4]!.padStart(2, '0');
      return `${full[1]}-${full[2]}-${full[3]}T${hh}:${full[5]}`;
    }

    const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) {
      return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T00:00`;
    }

    return null;
  }

  // ── number ───────────────────────────────────────────────────────────────
  if (inputType === 'number') {
    // Keep leading minus and one decimal point
    const cleaned = value.replace(/[^0-9.\-]/g, '');
    if (!cleaned || cleaned === '-' || cleaned === '.') return null;

    const n = Number(cleaned);
    if (Number.isNaN(n)) return null;

    // Respect min/max if present
    if (input.min !== '' && !Number.isNaN(Number(input.min)) && n < Number(input.min)) {
      return String(input.min);
    }
    if (input.max !== '' && !Number.isNaN(Number(input.max)) && n > Number(input.max)) {
      return String(input.max);
    }

    return String(n);
  }

  // ── tel: light cleanup (keep + and digits) ───────────────────────────────
  if (inputType === 'tel') {
    // Prefer original if it already looks like a phone; otherwise strip junk
    if (/^[+\d().\s\-]+$/.test(value)) return value;
    const digits = value.replace(/[^\d+]/g, '');
    return digits || value;
  }

  // ── email / url / text / search / password / default ─────────────────────
  return value;
}

// ─── Main Sync API ───────────────────────────────────────────────────────────

/**
 * Write a value into a form field (synchronous, no AI).
 * For select/radio/checkbox, uses fast local matching only.
 * If local match fails, returns 'no_matching_option'.
 *
 * Use fillElementAsync() if you want AI fallback for these element types.
 */
export function fillElement(element: Element | null, value: string): FillOutcome {
  if (!element) return { ok: false, reason: 'element_not_found' };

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
      return fillSelectSync(element, value);
    }

    if (element instanceof HTMLInputElement) {
      const inputType = element.type.toLowerCase();

      if (inputType === 'radio') {
        return fillRadioSync(element, value);
      }
      if (inputType === 'checkbox') {
        return fillCheckboxSync(element, value);
      }

      return fillInput(element, value);
    }

    return { ok: false, reason: 'unsupported_element_type' };
  } catch {
    return { ok: false, reason: 'exception_during_write' };
  }
}

/**
 * Async version — same as fillElement() but with AI fallback for
 * select/radio/checkbox when sync matching fails.
 *
 * Requires:
 *   - user to be signed in (AI needs auth)
 *   - aiEnabled = true
 *
 * @param element The DOM element
 * @param value   The user's stored value
 * @param fieldLabel Human label for the field (used in AI prompt)
 * @param aiEnabled Whether AI matching is enabled
 */
export async function fillElementAsync(
  element: Element | null,
  value: string,
  fieldLabel: string,
  aiEnabled: boolean
): Promise<FillOutcome> {
  // Try sync first
  const syncResult = fillElement(element, value);

  // If sync succeeded or failed for a non-matching reason, return it
  if (syncResult.ok) return syncResult;
  if (syncResult.reason !== 'no_matching_option') return syncResult;

  // Sync couldn't match. If AI is disabled, we're done.
  if (!aiEnabled) return syncResult;

  // AI fallback for select/radio/checkbox
  if (!element) return syncResult;

  try {
    if (element instanceof HTMLSelectElement) {
      return await fillSelectWithAi(element, value, fieldLabel);
    }
    if (element instanceof HTMLInputElement) {
      const inputType = element.type.toLowerCase();
      if (inputType === 'radio') {
        return await fillRadioWithAi(element, value, fieldLabel);
      }
      if (inputType === 'checkbox') {
        return await fillCheckboxWithAi(element, value, fieldLabel);
      }
    }
  } catch {
    return { ok: false, reason: 'exception_during_write' };
  }

  return syncResult;
}

// ─── Input Filling ───────────────────────────────────────────────────────────

function fillInput(input: HTMLInputElement, value: string): FillOutcome {
  const inputType = input.type.toLowerCase();

  if (UNSUPPORTED_INPUT_TYPES.has(inputType)) {
    return { ok: false, reason: 'unsupported_input_type' };
  }

  const formatted = formatValueForInput(input, value);
  if (formatted === null) {
    return { ok: false, reason: 'invalid_value_for_type' };
  }

  try {
    input.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  if (nativeInputValueSetter) {
    nativeInputValueSetter.call(input, formatted);
  } else {
    input.value = formatted;
  }

  // For month/date, some browsers only commit after a second assignment or input event
  if (
    (inputType === 'month' || inputType === 'date' || inputType === 'datetime-local') &&
    input.value !== formatted
  ) {
    try {
      input.value = formatted;
    } catch {
      // ignore
    }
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

function fillSelectSync(select: HTMLSelectElement, value: string): FillOutcome {
  const options = extractSelectOptions(select);
  const match = matchOptionSync(value, options);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  return applySelectMatch(select, match.option, match.strategy);
}

async function fillSelectWithAi(
  select: HTMLSelectElement,
  value: string,
  fieldLabel: string
): Promise<FillOutcome> {
  const options = extractSelectOptions(select);
  const match = await matchOption(value, options, fieldLabel, true);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  return applySelectMatch(select, match.option, match.strategy);
}

function applySelectMatch(
  select: HTMLSelectElement,
  option: FieldOption,
  strategy: string
): FillOutcome {
  try {
    select.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  const optionEl = option.element as HTMLOptionElement;

  if (nativeSelectValueSetter) {
    nativeSelectValueSetter.call(select, optionEl.value);
  } else {
    select.value = optionEl.value;
  }

  dispatchFillEvents(select);
  return { ok: true, strategy };
}

// ─── Radio Filling ───────────────────────────────────────────────────────────

function fillRadioSync(radio: HTMLInputElement, value: string): FillOutcome {
  const options = extractRadioOptions(radio);
  const match = matchOptionSync(value, options);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  return applyRadioMatch(match.option, match.strategy);
}

async function fillRadioWithAi(
  radio: HTMLInputElement,
  value: string,
  fieldLabel: string
): Promise<FillOutcome> {
  const options = extractRadioOptions(radio);
  const match = await matchOption(value, options, fieldLabel, true);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  return applyRadioMatch(match.option, match.strategy);
}

function applyRadioMatch(option: FieldOption, strategy: string): FillOutcome {
  const radio = option.element as HTMLInputElement;

  try {
    radio.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  if (nativeInputCheckedSetter) {
    nativeInputCheckedSetter.call(radio, true);
  } else {
    radio.checked = true;
  }

  dispatchFillEvents(radio);
  return { ok: true, strategy };
}

// ─── Checkbox Filling ────────────────────────────────────────────────────────

/**
 * Checkbox filling has two modes:
 *
 * MODE 1 — Standalone checkbox (single true/false):
 *   User value like "yes", "true", "on" → check
 *   User value like "no", "false", "off" → uncheck
 *
 * MODE 2 — Checkbox group (multiple related):
 *   User value should match one of the group's option labels
 *   Only that specific checkbox gets checked
 */
function fillCheckboxSync(checkbox: HTMLInputElement, value: string): FillOutcome {
  const trimmed = value.trim();
  const truthy = /^(true|yes|1|on|checked)$/i.test(trimmed);
  const falsy = /^(false|no|0|off|unchecked)$/i.test(trimmed);

  // Mode 1: Boolean checkbox
  if (truthy || falsy) {
    return setCheckboxState(checkbox, truthy);
  }

  // Mode 2: Group — try to match by value/label
  const options = extractCheckboxOptions(checkbox);
  const match = matchOptionSync(value, options);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  const target = match.option.element as HTMLInputElement;
  return setCheckboxState(target, true, match.strategy);
}

async function fillCheckboxWithAi(
  checkbox: HTMLInputElement,
  value: string,
  fieldLabel: string
): Promise<FillOutcome> {
  const trimmed = value.trim();
  const truthy = /^(true|yes|1|on|checked)$/i.test(trimmed);
  const falsy = /^(false|no|0|off|unchecked)$/i.test(trimmed);

  if (truthy || falsy) {
    return setCheckboxState(checkbox, truthy);
  }

  const options = extractCheckboxOptions(checkbox);
  const match = await matchOption(value, options, fieldLabel, true);

  if (!match) return { ok: false, reason: 'no_matching_option' };

  const target = match.option.element as HTMLInputElement;
  return setCheckboxState(target, true, match.strategy);
}

function setCheckboxState(
  checkbox: HTMLInputElement,
  checked: boolean,
  strategy?: string
): FillOutcome {
  try {
    checkbox.focus({ preventScroll: true });
  } catch {
    // ignore
  }

  if (nativeInputCheckedSetter) {
    nativeInputCheckedSetter.call(checkbox, checked);
  } else {
    checkbox.checked = checked;
  }

  dispatchFillEvents(checkbox);
  return { ok: true, strategy: strategy ?? 'boolean' };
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
 *   3. 'click'  — for radio/checkbox, some validation libraries need this too.
 *
 * We bubble all so parent form components with delegated listeners hear them.
 */
function dispatchFillEvents(element: Element): void {
  element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
  element.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));

  // For radio/checkbox, also dispatch click for validation libraries
  if (element instanceof HTMLInputElement) {
    const type = element.type.toLowerCase();
    if (type === 'radio' || type === 'checkbox') {
      element.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
    }
  }
}
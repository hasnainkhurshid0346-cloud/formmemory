/**
 * FieldExtractor
 *
 * WHAT: Converts a DOM element into a FieldDescriptor.
 * WHY:  The rest of the intelligence pipeline works with
 *       FieldDescriptors, not raw DOM elements. The descriptor
 *       captures every signal we can use for classification.
 * HOW:  Compose the other detectors to extract each signal.
 */

import type { FieldDescriptor } from '@formmemory/types';
import { extractNearbyText, findParentSectionLabel } from './ContextExtractor';
import { resolveLabel } from './LabelResolver';
import { generateSelector } from './SelectorGenerator';
import { isFieldSensitive } from './SensitivityDetector';
import { isElementVisible } from './VisibilityChecker';

// ─── ID Generation ────────────────────────────────────────────────────────────

let idCounter = 0;

/**
 * Generate an internal ID for a field descriptor.
 * Combines a counter with a page-load timestamp for uniqueness.
 */
function generateFieldId(): string {
  idCounter += 1;
  return `fm-field-${Date.now().toString(36)}-${idCounter}`;
}

// ─── Main Extractor ──────────────────────────────────────────────────────────

/**
 * Extract a FieldDescriptor from a DOM element.
 * Returns null if the element is not a valid form field.
 */
export function extractFieldDescriptor(element: HTMLElement): FieldDescriptor | null {
  if (!isFormField(element)) return null;

  const htmlType = getHtmlType(element);

  // Skip specific input types that we never process
  if (htmlType === 'submit' || htmlType === 'button' || htmlType === 'reset') {
    return null;
  }

  // Skip file inputs — we cannot autofill files
  if (htmlType === 'file') return null;

  // Skip image inputs (buttons)
  if (htmlType === 'image') return null;

  const label = resolveLabel(element);
  const nearbyText = extractNearbyText(element);
  const parentSectionLabel = findParentSectionLabel(element);
  const parentForm = findParentForm(element);
  const isSensitive = isFieldSensitive(element, label ?? '', nearbyText);
  const isVisible = isElementVisible(element);
  const isInShadowDom = detectShadowDomContext(element);

  return {
    id: generateFieldId(),
    selector: generateSelector(element),
    htmlId: element.id || null,
    htmlName: element.getAttribute('name'),
    htmlType,
    autocomplete: element.getAttribute('autocomplete'),
    label,
    placeholder: element.getAttribute('placeholder'),
    ariaLabel: element.getAttribute('aria-label'),
    ariaDescribedBy: resolveAriaDescribedBy(element),
    formId: parentForm?.id || null,
    formName: parentForm?.getAttribute('name') || null,
    formAction: parentForm?.getAttribute('action') || null,
    pageUrl: window.location.href,
    domain: window.location.hostname,
    nearbyText,
    parentSectionLabel,
    isSensitive,
    detectedAt: Date.now(),
    isVisible,
    isInShadowDom,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function isFormField(element: HTMLElement): boolean {
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
}

/**
 * Get the HTML input type. For non-input elements, return the tag name
 * as a stand-in (e.g., 'select', 'textarea').
 */
function getHtmlType(element: HTMLElement): string {
  if (element.tagName === 'INPUT') {
    return (element as HTMLInputElement).type.toLowerCase() || 'text';
  }
  return element.tagName.toLowerCase();
}

/**
 * Walk up the DOM to find the parent <form> element.
 */
function findParentForm(element: HTMLElement): HTMLFormElement | null {
  let current: HTMLElement | null = element.parentElement;
  let depth = 0;

  while (current && depth < 15) {
    if (current.tagName === 'FORM') {
      return current as HTMLFormElement;
    }
    current = current.parentElement;
    depth++;
  }

  return null;
}

/**
 * Resolve the text of elements referenced by aria-describedby.
 */
function resolveAriaDescribedBy(element: HTMLElement): string | null {
  const describedBy = element.getAttribute('aria-describedby');
  if (!describedBy) return null;

  const ids = describedBy.trim().split(/\s+/);
  const texts: string[] = [];

  for (const id of ids) {
    try {
      const escapedId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id;
      const el = document.querySelector(`#${escapedId}`);
      if (el?.textContent) {
        const cleaned = el.textContent.replace(/\s+/g, ' ').trim();
        if (cleaned) texts.push(cleaned);
      }
    } catch {
      // ignore invalid ids
    }
  }

  return texts.length > 0 ? texts.join(' ') : null;
}

/**
 * Detect whether an element is inside a Shadow DOM.
 * Walk up looking for a ShadowRoot host.
 */
function detectShadowDomContext(element: HTMLElement): boolean {
  const root = element.getRootNode();
  return root instanceof ShadowRoot;
}
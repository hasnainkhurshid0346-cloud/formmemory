/**
 * Types related to form field detection and classification.
 *
 * The data flow is:
 *   DOM element
 *     → FieldDescriptor (raw HTML metadata)
 *       → FieldClassification (what does this field mean?)
 *         → FieldMatch (what stored value should fill it?)
 *           → AutofillDecision (should we fill it, and how?)
 */

import type { CanonicalFieldType, Timestamp } from './common.js';

// ────────────────────────────────────────────────────────────────
// FIELD DESCRIPTOR
// Raw metadata extracted from a DOM element.
// Created by the Form Detector.
// ────────────────────────────────────────────────────────────────

/**
 * All metadata we can extract from a single form field.
 *
 * We extract as much information as possible because any one
 * attribute might be misleading or missing. The intelligence
 * engine uses all of these together.
 */
export interface FieldDescriptor {
  /** Our internal ID for tracking this field */
  id: string;

  /** CSS selector to locate this element in the DOM */
  selector: string;

  /** The element's id attribute */
  htmlId: string | null;

  /** The element's name attribute */
  htmlName: string | null;

  /**
   * The input type attribute.
   * Examples: 'text', 'email', 'tel', 'date', 'password', 'select'
   */
  htmlType: string;

  /**
   * The autocomplete attribute value.
   * This is the most reliable signal when present.
   * Examples: 'email', 'given-name', 'postal-code', 'new-password'
   */
  autocomplete: string | null;

  /** Text content of the associated <label> element */
  label: string | null;

  /** The placeholder attribute text */
  placeholder: string | null;

  /** The aria-label attribute */
  ariaLabel: string | null;

  /** Text of elements referenced by aria-describedby */
  ariaDescribedBy: string | null;

  /** The id of the parent <form> element, if any */
  formId: string | null;

  /** The name attribute of the parent <form> element */
  formName: string | null;

  /**
   * The action attribute of the parent form.
   * Gives context about what the form does.
   */
  formAction: string | null;

  /** Current page URL */
  pageUrl: string;

  /** Current domain (e.g., 'university.edu') */
  domain: string;

  /**
   * Text nodes near this field.
   * Useful for fields without explicit labels.
   */
  nearbyText: string[];

  /**
   * Legend text of the nearest <fieldset> ancestor.
   * E.g., "Education Information" for a group of education fields.
   */
  parentSectionLabel: string | null;

  /**
   * Pre-classified as sensitive by the Safety Engine.
   * If true, this field is blocked from learning/autofill.
   */
  isSensitive: boolean;

  /** Unix timestamp when this field was detected */
  detectedAt: Timestamp;

  /**
   * Whether this field is currently visible.
   * Hidden fields in multi-step forms should not be filled.
   */
  isVisible: boolean;

  /**
   * Whether this field is inside a Shadow DOM.
   * Affects how we interact with it.
   */
  isInShadowDom: boolean;
}

// ────────────────────────────────────────────────────────────────
// FIELD CLASSIFICATION
// The output of the Field Intelligence Engine.
// ────────────────────────────────────────────────────────────────

/**
 * The classification level that resolved this field.
 * Lower numbers are more deterministic and reliable.
 */
export type ClassificationLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * A single reason contributing to a classification decision.
 * Used for transparency ("Why did FormMemory fill this?")
 * and for debugging.
 */
export interface ClassificationReason {
  /** What type of signal contributed this reason */
  type:
    | 'html_type'           // input type="email" → EMAIL
    | 'autocomplete'        // autocomplete="given-name" → FIRST_NAME
    | 'exact_name_match'    // name="email" → EMAIL
    | 'fuzzy_name_match'    // name="eml" → EMAIL (fuzzy)
    | 'label_match'         // label "Email Address" → EMAIL
    | 'placeholder_match'   // placeholder "Enter email" → EMAIL
    | 'aria_label_match'    // aria-label "Email" → EMAIL
    | 'context_match'       // Nearby fields suggest EMAIL
    | 'section_match'       // Section "Education" → education fields
    | 'learned_alias'       // User previously mapped this label
    | 'user_correction'     // User explicitly corrected a previous misclassification
    | 'ai_classification'   // AI semantic classification
    | 'domain_pattern';     // Domain suggests field type

  /** Human-readable description of this reason */
  description: string;

  /**
   * How much this reason contributed to the total confidence.
   * Contributions sum to approximately the total confidence score.
   */
  contribution: number;
}

/**
 * The result of classifying a single field.
 * Output of the Field Intelligence Engine.
 */
export interface FieldClassification {
  /** Links back to the FieldDescriptor that was classified */
  fieldDescriptorId: string;

  /**
   * Our best guess at what canonical field type this is.
   * 'UNKNOWN' means we couldn't classify it.
   */
  canonicalField: CanonicalFieldType | 'UNKNOWN';

  /**
   * How confident we are in this classification.
   * 0.0 = no confidence, 1.0 = absolute certainty
   */
  confidence: number;

  /** All the reasons that contributed to this decision */
  reasons: ClassificationReason[];

  /** The classification level that produced the final answer */
  resolvedAtLevel: ClassificationLevel | null;

  /**
   * Alternative interpretations, in descending confidence order.
   * Useful when confidence is borderline.
   */
  alternatives: Array<{
    canonicalField: CanonicalFieldType;
    confidence: number;
  }>;

  /** Whether the Safety Engine has flagged this as sensitive */
  isSensitive: boolean;

  /** Whether learning is allowed for this field */
  shouldLearn: boolean;

  /** Whether autofill is allowed for this field */
  shouldAutofill: boolean;
}
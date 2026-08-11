/**
 * Level 1: HTML Semantics
 *
 * WHAT: Classify based on the HTML input type attribute.
 * WHY:  <input type="email"> is the browser telling us "this is an email".
 *       When present, this is nearly always correct.
 * HOW:  Direct type-to-canonical mapping.
 *
 * Strong signals: email, tel, url, date-of-birth (when type=date and label matches)
 * Weak signals:  text, number, textarea (too generic, we pass to next level)
 */

import type { CanonicalFieldType } from '@formmemory/types';
import type { LevelSignal } from '../ClassificationCombiner';

/**
 * Map of HTML input types to canonical fields.
 * Only types that give us reliable, high-confidence classification.
 */
const HTML_TYPE_MAP: Readonly<Record<string, { canonicalField: CanonicalFieldType; confidence: number }>> = {
  email: { canonicalField: 'EMAIL', confidence: 0.99 },
  tel: { canonicalField: 'PHONE', confidence: 0.94 },
  url: { canonicalField: 'WEBSITE', confidence: 0.90 },
};

/**
 * Classify a field based purely on its HTML input type.
 * Returns a signal or null if this level does not resolve the field.
 */
export function classifyByHtmlSemantics(descriptor: {
  htmlType: string;
}): LevelSignal | null {
  const type = descriptor.htmlType.toLowerCase();
  const mapping = HTML_TYPE_MAP[type];

  if (!mapping) return null;

  return {
    level: 1,
    canonicalField: mapping.canonicalField,
    confidence: mapping.confidence,
    reason: {
      type: 'html_type',
      description: `Input type is "${type}"`,
      contribution: mapping.confidence,
    },
  };
}
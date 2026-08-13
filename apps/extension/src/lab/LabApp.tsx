/**
 * Field Learning Lab
 *
 * WHAT: A developer tool for testing FormMemory's Field Intelligence Engine.
 *       Paste raw HTML containing a form field. The Lab parses it, extracts
 *       a FieldDescriptor, runs it through all 7 classification levels, and
 *       displays the complete classification report.
 *
 * WHY:  Testing the intelligence engine on real-world HTML without visiting
 *       actual websites. Fix classification bugs without manual browser testing.
 *
 * HOW:  The Lab runs in the extension page context. It can import the
 *       intelligence engine directly — no message passing needed.
 *       A DOMParser parses the pasted HTML so we can extract a real DOM
 *       element and build a real FieldDescriptor from it.
 *
 * ACCESS: chrome-extension://[extension-id]/lab.html
 */

import React, { useState, useRef, useCallback } from 'react';
import {
  FlaskConical,
  Play,
  RotateCcw,
  Shield,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Info,
  Zap,
  Lock,
  CircleHelp,
} from 'lucide-react';
import type {
  CanonicalFieldType,
  FieldClassification,
  FieldDescriptor,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS } from '@formmemory/types';
import { FieldIntelligenceEngine } from '../intelligence/FieldIntelligenceEngine';
import { buildFormContext } from '../safety/FormContext';
import { safetyEngine } from '../safety/SafetyEngine';

// ─── Constants ────────────────────────────────────────────────────────────────

const EXAMPLE_SNIPPETS: Array<{ label: string; html: string }> = [
  {
    label: 'Email (explicit)',
    html: `<label for="email">Email Address</label>\n<input type="email" id="email" name="email" autocomplete="email" placeholder="you@example.com">`,
  },
  {
    label: 'University (unusual label)',
    html: `<label for="inst">Academic Institution</label>\n<input type="text" id="inst" name="institution" placeholder="Your university name">`,
  },
  {
    label: 'Phone (ambiguous)',
    html: `<label for="phone">Contact Number</label>\n<input type="tel" id="phone" name="contact_number">`,
  },
  {
    label: 'Password (sensitive)',
    html: `<label for="pwd">Password</label>\n<input type="password" id="pwd" name="password" autocomplete="new-password">`,
  },
  {
    label: 'First name (autocomplete)',
    html: `<input type="text" name="fname" autocomplete="given-name" placeholder="First name">`,
  },
  {
    label: 'Unknown field',
    html: `<label for="x">Preferred Pronoun</label>\n<input type="text" id="x" name="pronoun">`,
  },
  {
    label: 'City (address)',
    html: `<label for="city">City / Town</label>\n<input type="text" id="city" name="city" autocomplete="address-level2">`,
  },
  {
    label: 'Textarea (bio)',
    html: `<label for="bio">Tell us about yourself</label>\n<textarea id="bio" name="bio" rows="4"></textarea>`,
  },
];

// ─── Intelligence Engine (singleton for this page) ────────────────────────────

const engine = new FieldIntelligenceEngine();

// ─── Types ────────────────────────────────────────────────────────────────────

interface LabResult {
  descriptor: FieldDescriptor;
  classification: FieldClassification;
  safetyResults: {
    shouldLearn: boolean;
    shouldAutofill: boolean;
    shouldSync: boolean;
    learnReason: string;
    autofillReason: string;
    syncReason: string;
  };
  processingMs: number;
}

type LabState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'result'; result: LabResult };

// ─── Main App ─────────────────────────────────────────────────────────────────

export function LabApp(): React.ReactElement {
  const [html, setHtml] = useState('');
  const [labState, setLabState] = useState<LabState>({ status: 'idle' });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const analyze = useCallback((): void => {
    const trimmed = html.trim();
    if (!trimmed) {
      setLabState({ status: 'error', message: 'Please paste some HTML first.' });
      return;
    }

    setLabState({ status: 'idle' });

    try {
      const result = analyzeHtml(trimmed);
      setLabState({ status: 'result', result });
    } catch (error) {
      setLabState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Analysis failed.',
      });
    }
  }, [html]);

  const reset = useCallback((): void => {
    setHtml('');
    setLabState({ status: 'idle' });
    textareaRef.current?.focus();
  }, []);

  const loadExample = useCallback((snippet: { label: string; html: string }): void => {
    setHtml(snippet.html);
    setLabState({ status: 'idle' });
    textareaRef.current?.focus();
  }, []);

  return (
    <div style={styles.page}>
      {/* ── Header ── */}
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <img
  src={chrome.runtime.getURL('logo.png')}
  alt="Fyllo"
  style={{ width: 36, height: 36, objectFit: 'contain' }}
/>
          <div>
            <div style={styles.headerTitle}>
              <FlaskConical size={16} strokeWidth={2} color="var(--brand-600)" />
              Field Learning Lab
            </div>
            <div style={styles.headerSubtitle}>
              Test the Field Intelligence Engine on any HTML input
            </div>
          </div>
        </div>
        <div style={styles.headerBadge}>Developer Tool</div>
      </header>

      <div style={styles.layout}>
        {/* ── Left Panel: Input ── */}
        <div style={styles.leftPanel}>
          {/* Example snippets */}
          <Card title="Examples" icon={<Info size={13} strokeWidth={2} />}>
            <div style={styles.snippetGrid}>
              {EXAMPLE_SNIPPETS.map((snippet) => (
                <button
                  key={snippet.label}
                  style={styles.snippetButton}
                  onClick={() => loadExample(snippet)}
                >
                  {snippet.label}
                </button>
              ))}
            </div>
          </Card>

          {/* HTML Input */}
          <Card title="Paste HTML" icon={<FlaskConical size={13} strokeWidth={2} />}>
            <div style={styles.inputArea}>
              <textarea
                ref={textareaRef}
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                placeholder={`Paste a form field's HTML here.\n\nExamples:\n<label for="email">Email Address</label>\n<input type="email" id="email" name="email">\n\n<input type="text" name="institution" placeholder="Academic Institution">`}
                style={styles.textarea}
                spellCheck={false}
                autoComplete="off"
              />
            </div>

            <div style={styles.inputActions}>
              <button
                style={styles.resetButton}
                onClick={reset}
                disabled={!html}
              >
                <RotateCcw size={13} strokeWidth={2} />
                Reset
              </button>
              <button
                style={{
                  ...styles.analyzeButton,
                  opacity: !html.trim() ? 0.5 : 1,
                  cursor: !html.trim() ? 'not-allowed' : 'pointer',
                }}
                onClick={analyze}
                disabled={!html.trim()}
              >
                <Play size={13} strokeWidth={2.5} />
                Analyze
              </button>
            </div>
          </Card>

          {/* Privacy note */}
          <div style={styles.privacyNote}>
            <Shield size={12} strokeWidth={2} color="var(--brand-500)" />
            <span>
              Analysis runs entirely locally. No HTML is sent to any server.
            </span>
          </div>
        </div>

        {/* ── Right Panel: Results ── */}
        <div style={styles.rightPanel}>
          {labState.status === 'idle' && <EmptyState />}
          {labState.status === 'error' && <ErrorState message={labState.message} />}
          {labState.status === 'result' && <ResultPanel result={labState.result} />}
        </div>
      </div>
    </div>
  );
}

// ─── Analysis Logic ───────────────────────────────────────────────────────────

/**
 * Parse HTML, extract a FieldDescriptor, run classification.
 *
 * We use DOMParser to parse the HTML string into a real DOM tree.
 * This gives us the same DOM APIs the FormDetector uses on real pages,
 * without injecting anything into the current document.
 */
function analyzeHtml(rawHtml: string): LabResult {
  const startTime = performance.now();

  // Parse the HTML into a real DOM
  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<!DOCTYPE html><html><body>${rawHtml}</body></html>`,
    'text/html'
  );

  // Find the first form field element
  const element = doc.querySelector('input, textarea, select');
  if (!element) {
    throw new Error(
      'No form field found in the HTML. Make sure your snippet contains an <input>, <textarea>, or <select> element.'
    );
  }

  // Extract the field descriptor
  const descriptor = buildDescriptorFromElement(
    element as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  );

  // Run classification
  const classification = engine.classify(descriptor);

  // Run safety checks
  const context = buildFormContext([classification], 'lab.formmemory.local');
  const safetyInput = { descriptor, classification, context };

  const learnDecision = safetyEngine.shouldLearn(safetyInput);
  const autofillDecision = safetyEngine.shouldAutofill(safetyInput);
  const syncDecision = safetyEngine.shouldSync(safetyInput);

  const processingMs = performance.now() - startTime;

  return {
    descriptor,
    classification,
    safetyResults: {
      shouldLearn: learnDecision.allowed,
      shouldAutofill: autofillDecision.allowed,
      shouldSync: syncDecision.allowed,
      learnReason: learnDecision.allowed ? 'Permitted' : learnDecision.reasonMessage,
      autofillReason: autofillDecision.allowed ? 'Permitted' : autofillDecision.reasonMessage,
      syncReason: syncDecision.allowed ? 'Permitted' : syncDecision.reasonMessage,
    },
    processingMs,
  };
}

/**
 * Build a FieldDescriptor from a parsed DOM element.
 * Self-contained — mirrors what FieldExtractor does in the content script
 * but adapted for a detached document context.
 */
function buildDescriptorFromElement(
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
): FieldDescriptor {
  const htmlId = element.getAttribute('id') ?? null;
  const htmlName = element.getAttribute('name') ?? null;
  const htmlType =
    element instanceof HTMLInputElement
      ? (element.getAttribute('type') ?? 'text').toLowerCase()
      : element.tagName.toLowerCase();
  const autocomplete = element.getAttribute('autocomplete') ?? null;
  const placeholder = element.getAttribute('placeholder') ?? null;
  const ariaLabel = element.getAttribute('aria-label') ?? null;

  // ── Label resolution (5 strategies) ──
  const label = resolveLabelForElement(element);

  // ── Sensitivity detection ──
  const sensitiveTypes = ['password', 'hidden'];
  const sensitivePatterns = [
    'password', 'passwd', 'pwd', 'cvv', 'cvc', 'ccv',
    'security-code', 'card-verification', 'otp', 'one-time',
    'verification-code', 'pin', '2fa', 'auth-code',
  ];

  const nameOrId = `${htmlName ?? ''} ${htmlId ?? ''}`.toLowerCase();
  const labelLower = (label ?? '').toLowerCase();
  const isSensitive =
    sensitiveTypes.includes(htmlType) ||
    sensitivePatterns.some(
      (p) =>
        nameOrId.includes(p) ||
        labelLower.includes(p) ||
        (autocomplete?.includes(p) ?? false)
    );

  // ── Nearby text from parent element ──
  const nearbyText: string[] = [];
  const parent = element.parentElement;
  if (parent) {
    parent.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent?.trim();
        if (text && text.length > 0) nearbyText.push(text);
      }
    });
  }

  // ── Parent section label ──
  const fieldset = element.closest('fieldset');
  const legend = fieldset?.querySelector('legend');
  const parentSectionLabel = legend?.textContent?.trim() ?? null;

  // ── Form attributes ──
  const form = element.closest('form');
  const formId = form?.getAttribute('id') ?? null;
  const formName = form?.getAttribute('name') ?? null;
  const formAction = form?.getAttribute('action') ?? null;

  return {
    id: `lab-field-${Date.now()}`,
    selector: buildSelector(element),
    htmlId,
    htmlName,
    htmlType,
    autocomplete,
    label,
    placeholder,
    ariaLabel,
    ariaDescribedBy: null,
    formId,
    formName,
    formAction,
    pageUrl: 'chrome-extension://lab',
    domain: 'lab.formmemory.local',
    nearbyText,
    parentSectionLabel,
    isSensitive,
    detectedAt: Date.now(),
    isVisible: true,
    isInShadowDom: false,
  };
}

/**
 * Resolve the label text for a form element.
 * Tries 5 strategies in order:
 *   1. Explicit <label for="id">
 *   2. Wrapping <label>
 *   3. aria-label attribute
 *   4. aria-labelledby reference
 *   5. Preceding sibling text
 */
function resolveLabelForElement(element: Element): string | null {
  const doc = element.ownerDocument;
  if (!doc) return null;

  // Strategy 1: Explicit label via for="id"
  const id = element.getAttribute('id');
  if (id) {
    const explicitLabel = doc.querySelector(`label[for="${id}"]`);
    if (explicitLabel?.textContent) {
      return explicitLabel.textContent.trim();
    }
  }

  // Strategy 2: Wrapping label
  const wrappingLabel = element.closest('label');
  if (wrappingLabel) {
    const clone = wrappingLabel.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, textarea, select').forEach((el) => el.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }

  // Strategy 3: aria-label
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.trim();

  // Strategy 4: aria-labelledby
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const ids = labelledBy.split(/\s+/);
    const texts = ids
      .map((refId) => doc.getElementById(refId)?.textContent?.trim())
      .filter(Boolean);
    if (texts.length > 0) return texts.join(' ');
  }

  // Strategy 5: Preceding sibling text or element
  let sibling: Node | null = element.previousSibling;
  while (sibling) {
    if (sibling.nodeType === Node.TEXT_NODE) {
      const text = sibling.textContent?.trim();
      if (text && text.length > 1) return text;
    } else if (sibling.nodeType === Node.ELEMENT_NODE) {
      const el = sibling as Element;
      if (['LABEL', 'SPAN', 'DIV', 'P'].includes(el.tagName)) {
        const text = el.textContent?.trim();
        if (text && text.length > 1 && text.length < 100) return text;
      }
    }
    sibling = sibling.previousSibling;
  }

  return null;
}

function buildSelector(element: Element): string {
  const id = element.getAttribute('id');
  if (id) return `#${id}`;
  const name = element.getAttribute('name');
  if (name) return `[name="${name}"]`;
  return element.tagName.toLowerCase();
}

// ─── Result Panel ─────────────────────────────────────────────────────────────

function ResultPanel({ result }: { result: LabResult }): React.ReactElement {
  const { descriptor, classification, safetyResults, processingMs } = result;

  const canonicalLabel =
    classification.canonicalField === 'UNKNOWN'
      ? 'Unknown'
      : (CANONICAL_FIELD_LABELS[
          classification.canonicalField as keyof typeof CANONICAL_FIELD_LABELS
        ] ?? classification.canonicalField);

  const confidencePercent = Math.round(classification.confidence * 100);

  const confidenceColor =
    classification.confidence >= 0.9
      ? '#12b76a'
      : classification.confidence >= 0.7
        ? '#6938ef'
        : classification.confidence >= 0.6
          ? '#f79009'
          : '#f04438';

  return (
    <div className="slide-in" style={styles.resultPanel}>
      {/* ── Summary Card ── */}
      <div style={styles.summaryCard}>
        <div style={styles.summaryMain}>
          <div style={styles.summaryCanonical}>
            {classification.isSensitive ? (
              <span style={styles.tagSensitive}>
                <Lock size={11} strokeWidth={2.5} />
                Sensitive — Protected
              </span>
            ) : classification.canonicalField === 'UNKNOWN' ? (
              <span style={styles.tagUnknown}>
                <CircleHelp size={11} strokeWidth={2.5} />
                Unknown Field
              </span>
            ) : (
              <span style={styles.tagRecognized}>
                <CheckCircle2 size={11} strokeWidth={2.5} />
                {canonicalLabel}
              </span>
            )}
          </div>

          <div style={styles.summaryMeta}>
            <span style={styles.summaryMetaItem}>
              Level {classification.resolvedAtLevel ?? '—'}
            </span>
            <span style={styles.summaryMetaDot}>·</span>
            <span style={styles.summaryMetaItem}>
              {processingMs.toFixed(1)}ms
            </span>
          </div>
        </div>

        {/* Confidence bar */}
        {!classification.isSensitive && (
          <div style={styles.summaryConfidence}>
            <div style={styles.confidenceBarRow}>
              <span style={styles.confidenceLabel}>Confidence</span>
              <span style={{ ...styles.confidencePercent, color: confidenceColor }}>
                {confidencePercent}%
              </span>
            </div>
            <div style={styles.confidenceTrack}>
              <div
                style={{
                  ...styles.confidenceFill,
                  width: `${confidencePercent}%`,
                  backgroundColor: confidenceColor,
                }}
              />
            </div>
            <div style={styles.confidenceLevelLabel}>
              {getConfidenceLevelLabel(classification.confidence)}
            </div>
          </div>
        )}
      </div>

      {/* ── Extracted Descriptor ── */}
      <CollapsibleCard
        title="Extracted Field Descriptor"
        icon={<Info size={13} strokeWidth={2} />}
        defaultOpen
      >
        <DescriptorTable descriptor={descriptor} />
      </CollapsibleCard>

      {/* ── Classification Reasons ── */}
      {classification.reasons.length > 0 && (
        <CollapsibleCard
          title={`Classification Reasons (${classification.reasons.length})`}
          icon={<Zap size={13} strokeWidth={2} />}
          defaultOpen
        >
          <ReasonsTable classification={classification} />
        </CollapsibleCard>
      )}

      {/* ── Alternative Interpretations ── */}
      {classification.alternatives.length > 0 && (
        <CollapsibleCard
          title={`Alternative Interpretations (${classification.alternatives.length})`}
          icon={<AlertCircle size={13} strokeWidth={2} />}
          defaultOpen={false}
        >
          <AlternativesTable alternatives={classification.alternatives} />
        </CollapsibleCard>
      )}

      {/* ── Safety Gates ── */}
      <CollapsibleCard
        title="Safety Gate Results"
        icon={<Shield size={13} strokeWidth={2} />}
        defaultOpen
      >
        <SafetyTable safetyResults={safetyResults} />
      </CollapsibleCard>

      {/* ── Raw JSON ── */}
      <CollapsibleCard
        title="Raw Classification JSON"
        icon={<FlaskConical size={13} strokeWidth={2} />}
        defaultOpen={false}
      >
        <JsonViewer data={classification} />
      </CollapsibleCard>
    </div>
  );
}

// ─── Descriptor Table ─────────────────────────────────────────────────────────

function DescriptorTable({ descriptor }: { descriptor: FieldDescriptor }): React.ReactElement {
  const rows: Array<{ key: string; value: string | null; highlight?: boolean }> = [
    { key: 'Label', value: descriptor.label, highlight: true },
    { key: 'Type', value: descriptor.htmlType, highlight: true },
    { key: 'Name (name=)', value: descriptor.htmlName },
    { key: 'ID (id=)', value: descriptor.htmlId },
    { key: 'Autocomplete', value: descriptor.autocomplete, highlight: true },
    { key: 'Placeholder', value: descriptor.placeholder },
    { key: 'aria-label', value: descriptor.ariaLabel },
    { key: 'Section label', value: descriptor.parentSectionLabel },
    { key: 'Form ID', value: descriptor.formId },
    { key: 'Is sensitive', value: descriptor.isSensitive ? 'YES' : 'no' },
  ];

  return (
    <div style={styles.tableContainer}>
      {rows.map((row) => (
        <div
          key={row.key}
          style={{
            ...styles.tableRow,
            backgroundColor: row.highlight && row.value
              ? 'var(--brand-50)'
              : 'transparent',
          }}
        >
          <span style={styles.tableKey}>{row.key}</span>
          <span
            style={{
              ...styles.tableValue,
              color: row.value
                ? row.highlight
                  ? 'var(--brand-700)'
                  : 'var(--text-primary)'
                : 'var(--text-quaternary)',
              fontStyle: row.value ? 'normal' : 'italic',
            }}
          >
            {row.value ?? 'not present'}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Reasons Table ────────────────────────────────────────────────────────────

function ReasonsTable({
  classification,
}: {
  classification: FieldClassification;
}): React.ReactElement {
  return (
    <div style={styles.reasonsContainer}>
      {classification.reasons.map((reason, i) => {
        const contributionPercent = Math.round(reason.contribution * 100);
        return (
          <div key={i} style={styles.reasonRow}>
            <div style={styles.reasonHeader}>
              <span style={styles.reasonType}>{formatReasonType(reason.type)}</span>
              <span style={styles.reasonContribution}>+{contributionPercent}%</span>
            </div>
            <div style={styles.reasonDescription}>{reason.description}</div>
          </div>
        );
      })}
    </div>
  );
}

function formatReasonType(type: string): string {
  return type
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// ─── Alternatives Table ───────────────────────────────────────────────────────

function AlternativesTable({
  alternatives,
}: {
  alternatives: Array<{ canonicalField: CanonicalFieldType; confidence: number }>;
}): React.ReactElement {
  return (
    <div style={styles.tableContainer}>
      {alternatives.map((alt, i) => {
        const label =
          CANONICAL_FIELD_LABELS[
            alt.canonicalField as keyof typeof CANONICAL_FIELD_LABELS
          ] ?? alt.canonicalField;
        const percent = Math.round(alt.confidence * 100);
        return (
          <div key={i} style={styles.tableRow}>
            <span style={styles.tableKey}>{label}</span>
            <div style={styles.altConfidenceRow}>
              <div style={styles.altTrack}>
                <div style={{ ...styles.altFill, width: `${percent}%` }} />
              </div>
              <span style={styles.altPercent}>{percent}%</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Safety Table ─────────────────────────────────────────────────────────────

function SafetyTable({
  safetyResults,
}: {
  safetyResults: LabResult['safetyResults'];
}): React.ReactElement {
  const gates: Array<{
    label: string;
    allowed: boolean;
    reason: string;
  }> = [
    {
      label: 'shouldLearn()',
      allowed: safetyResults.shouldLearn,
      reason: safetyResults.learnReason,
    },
    {
      label: 'shouldAutofill()',
      allowed: safetyResults.shouldAutofill,
      reason: safetyResults.autofillReason,
    },
    {
      label: 'shouldSync()',
      allowed: safetyResults.shouldSync,
      reason: safetyResults.syncReason,
    },
  ];

  return (
    <div style={styles.tableContainer}>
      {gates.map((gate) => (
        <div key={gate.label} style={styles.tableRow}>
          <span style={styles.safetyKey}>{gate.label}</span>
          <div style={styles.safetyResult}>
            {gate.allowed ? (
              <CheckCircle2 size={13} strokeWidth={2.5} color="#12b76a" />
            ) : (
              <XCircle size={13} strokeWidth={2.5} color="#f04438" />
            )}
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: gate.allowed ? '#067647' : '#B42318',
              }}
            >
              {gate.allowed ? 'allowed' : 'blocked'}
            </span>
            {!gate.allowed && <span style={styles.safetyReason}>{gate.reason}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── JSON Viewer ──────────────────────────────────────────────────────────────

function JsonViewer({ data }: { data: unknown }): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(data, null, 2);

  function handleCopy(): void {
    void navigator.clipboard.writeText(json).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div style={styles.jsonViewer}>
      <button style={styles.copyButton} onClick={handleCopy}>
        {copied ? (
          <>
            <Check size={11} strokeWidth={2.5} />
            Copied
          </>
        ) : (
          <>
            <Copy size={11} strokeWidth={2} />
            Copy
          </>
        )}
      </button>
      <pre style={styles.jsonPre}>{json}</pre>
    </div>
  );
}

// ─── Collapsible Card ─────────────────────────────────────────────────────────

function CollapsibleCard({
  title,
  icon,
  children,
  defaultOpen = true,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}): React.ReactElement {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div style={styles.card}>
      <button style={styles.cardHeader} onClick={() => setIsOpen((v) => !v)}>
        <span style={styles.cardHeaderLeft}>
          <span style={styles.cardIcon}>{icon}</span>
          <span style={styles.cardTitle}>{title}</span>
        </span>
        {isOpen ? (
          <ChevronDown size={13} strokeWidth={2} color="var(--text-tertiary)" />
        ) : (
          <ChevronRight size={13} strokeWidth={2} color="var(--text-tertiary)" />
        )}
      </button>
      {isOpen && <div style={styles.cardBody}>{children}</div>}
    </div>
  );
}

// ─── Shared Card ─────────────────────────────────────────────────────────────

function Card({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <div style={styles.card}>
      <div style={styles.cardHeader}>
        <span style={styles.cardHeaderLeft}>
          <span style={styles.cardIcon}>{icon}</span>
          <span style={styles.cardTitle}>{title}</span>
        </span>
      </div>
      <div style={styles.cardBody}>{children}</div>
    </div>
  );
}

// ─── Empty and Error States ───────────────────────────────────────────────────

function EmptyState(): React.ReactElement {
  return (
    <div style={styles.emptyState}>
      <FlaskConical size={36} strokeWidth={1.5} color="var(--brand-300)" />
      <div style={styles.emptyTitle}>Ready to analyze</div>
      <div style={styles.emptyDescription}>
        Paste HTML containing a form field on the left,
        then click Analyze to see the full classification report.
      </div>
      <div style={styles.emptyTip}>
        Try one of the example snippets to get started.
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }): React.ReactElement {
  return (
    <div style={styles.errorState}>
      <AlertCircle size={24} strokeWidth={1.5} color="#f04438" />
      <div style={styles.errorTitle}>Analysis failed</div>
      <div style={styles.errorMessage}>{message}</div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getConfidenceLevelLabel(confidence: number): string {
  if (confidence >= 0.95) return 'Very high confidence — safe to autofill';
  if (confidence >= 0.80) return 'High confidence — will suggest';
  if (confidence >= 0.60) return 'Medium confidence — ask for confirmation';
  return 'Low confidence — will skip';
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column' as const,
    backgroundColor: 'var(--bg-app)',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 24px',
    backgroundColor: 'var(--bg-surface)',
    borderBottom: '1px solid var(--border-default)',
    boxShadow: 'var(--shadow-xs)',
  },

  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },

  logoMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    background: 'linear-gradient(135deg, #7a5af8 0%, #6938ef 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    boxShadow: 'var(--shadow-brand)',
  },

  logoText: {
    fontSize: 12,
    fontWeight: 700,
    color: '#ffffff',
    letterSpacing: '-0.03em',
  },

  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 16,
    fontWeight: 700,
    color: 'var(--text-primary)',
    letterSpacing: '-0.02em',
  },

  headerSubtitle: {
    fontSize: 12,
    color: 'var(--text-tertiary)',
    marginTop: 3,
    fontWeight: 400,
  },

  headerBadge: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--brand-700)',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-200)',
    borderRadius: 'var(--radius-full)',
    padding: '4px 12px',
    letterSpacing: '0.02em',
  },

  layout: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '380px 1fr',
    gap: 0,
    alignItems: 'start',
    minHeight: 0,
  },

  leftPanel: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 12,
    padding: '20px 16px 20px 20px',
    borderRight: '1px solid var(--border-default)',
    minHeight: 'calc(100vh - 73px)',
    backgroundColor: 'var(--bg-surface)',
  },

  rightPanel: {
    padding: '20px 20px 20px 16px',
    overflowY: 'auto' as const,
  },

  snippetGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 6,
  },

  snippetButton: {
    padding: '7px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--brand-700)',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    letterSpacing: '-0.005em',
    transition: 'background-color var(--duration-fast) var(--ease-out)',
    lineHeight: 1.3,
  },

  inputArea: {
    display: 'flex',
    flexDirection: 'column' as const,
  },

  textarea: {
    width: '100%',
    minHeight: 200,
    padding: '12px',
    fontSize: 12,
    fontFamily: 'var(--font-mono)',
    color: 'var(--text-primary)',
    backgroundColor: 'var(--bg-subtle)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-md)',
    resize: 'vertical' as const,
    outline: 'none',
    lineHeight: 1.6,
    letterSpacing: 0,
  },

  inputActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
  },

  resetButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text-secondary)',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'background-color var(--duration-fast) var(--ease-out)',
  },

  analyzeButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 16px',
    fontSize: 12,
    fontWeight: 600,
    color: '#ffffff',
    background: 'linear-gradient(180deg, #7a5af8 0%, #6938ef 100%)',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    boxShadow: 'var(--shadow-brand)',
    transition: 'opacity var(--duration-fast) var(--ease-out)',
    letterSpacing: '-0.005em',
  },

  privacyNote: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 7,
    padding: '10px 12px',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    fontSize: 11,
    color: 'var(--brand-700)',
    fontWeight: 500,
    lineHeight: 1.5,
  },

  card: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    overflow: 'hidden' as const,
    boxShadow: 'var(--shadow-xs)',
  },

  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    borderBottom: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--neutral-50)',
    width: '100%',
    border: 'none',
    cursor: 'pointer',
    borderRadius: 0,
  },

  cardHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  cardIcon: {
    display: 'flex',
    alignItems: 'center',
    color: 'var(--brand-600)',
  },

  cardTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-secondary)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.07em',
  },

  cardBody: {
    padding: '12px 14px',
  },

  resultPanel: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 12,
  },

  summaryCard: {
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    padding: '16px 18px',
    boxShadow: 'var(--shadow-sm)',
  },

  summaryMain: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  summaryCanonical: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  summaryMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },

  summaryMetaItem: {
    fontSize: 11,
    color: 'var(--text-tertiary)',
    fontWeight: 500,
  },

  summaryMetaDot: {
    color: 'var(--text-quaternary)',
    fontSize: 11,
  },

  summaryConfidence: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
  },

  confidenceBarRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  confidenceLabel: {
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--text-tertiary)',
  },

  confidencePercent: {
    fontSize: 16,
    fontWeight: 700,
    letterSpacing: '-0.02em',
  },

  confidenceTrack: {
    height: 6,
    backgroundColor: 'var(--neutral-100)',
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden' as const,
  },

  confidenceFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    transition: 'width 0.3s var(--ease-out)',
  },

  confidenceLevelLabel: {
    fontSize: 11,
    color: 'var(--text-tertiary)',
    fontWeight: 400,
  },

  tagRecognized: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    fontWeight: 700,
    color: 'var(--brand-700)',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-200)',
    borderRadius: 'var(--radius-full)',
    padding: '4px 12px',
    letterSpacing: '-0.005em',
  },

  tagSensitive: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    fontWeight: 700,
    color: '#B42318',
    backgroundColor: '#FEF3F2',
    border: '1px solid #FECDCA',
    borderRadius: 'var(--radius-full)',
    padding: '4px 12px',
  },

  tagUnknown: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    fontSize: 13,
    fontWeight: 700,
    color: 'var(--text-tertiary)',
    backgroundColor: 'var(--neutral-50)',
    border: '1px solid var(--border-strong)',
    borderRadius: 'var(--radius-full)',
    padding: '4px 12px',
  },

  tableContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 1,
  },

  tableRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 12,
    padding: '7px 10px',
    borderRadius: 'var(--radius-sm)',
  },

  tableKey: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-tertiary)',
    minWidth: 120,
    flexShrink: 0,
    letterSpacing: '0.01em',
  },

  tableValue: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '-0.005em',
    lineHeight: 1.4,
    fontFamily: 'var(--font-mono)',
    wordBreak: 'break-all' as const,
  },

  reasonsContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  },

  reasonRow: {
    padding: '8px 10px',
    backgroundColor: 'var(--bg-subtle)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-subtle)',
  },

  reasonHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },

  reasonType: {
    fontSize: 10,
    fontWeight: 700,
    color: 'var(--brand-600)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  },

  reasonContribution: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--success-500)',
  },

  reasonDescription: {
    fontSize: 12,
    color: 'var(--text-secondary)',
    fontWeight: 400,
    lineHeight: 1.4,
    letterSpacing: '-0.005em',
  },

  altConfidenceRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },

  altTrack: {
    flex: 1,
    height: 4,
    backgroundColor: 'var(--neutral-100)',
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden' as const,
  },

  altFill: {
    height: '100%',
    backgroundColor: 'var(--neutral-300)',
    borderRadius: 'var(--radius-full)',
  },

  altPercent: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-tertiary)',
    minWidth: 30,
    textAlign: 'right' as const,
  },

  safetyKey: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--text-tertiary)',
    minWidth: 120,
    flexShrink: 0,
    fontFamily: 'var(--font-mono)',
  },

  safetyResult: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap' as const,
  },

  safetyReason: {
    fontSize: 11,
    color: '#B42318',
    fontWeight: 400,
    letterSpacing: '-0.005em',
  },

  jsonViewer: {
    position: 'relative' as const,
  },

  copyButton: {
    position: 'absolute' as const,
    top: 8,
    right: 8,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--text-tertiary)',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-sm)',
    padding: '3px 8px',
    cursor: 'pointer',
    letterSpacing: '0.02em',
  },

  jsonPre: {
    fontSize: 11,
    fontFamily: 'var(--font-mono)',
    color: 'var(--text-secondary)',
    backgroundColor: 'var(--bg-subtle)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-md)',
    padding: '12px',
    overflowX: 'auto' as const,
    lineHeight: 1.6,
    whiteSpace: 'pre' as const,
    wordBreak: 'normal' as const,
    maxHeight: 400,
    overflowY: 'auto' as const,
  },

  emptyState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: '60px 32px',
    textAlign: 'center' as const,
    minHeight: 400,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--text-primary)',
    letterSpacing: '-0.02em',
    marginTop: 8,
  },

  emptyDescription: {
    fontSize: 13,
    color: 'var(--text-secondary)',
    lineHeight: 1.6,
    maxWidth: 360,
    fontWeight: 400,
  },

  emptyTip: {
    fontSize: 12,
    color: 'var(--brand-600)',
    fontWeight: 500,
    marginTop: 4,
  },

  errorState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 10,
    padding: '40px 32px',
    textAlign: 'center' as const,
  },

  errorTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#B42318',
    letterSpacing: '-0.01em',
  },

  errorMessage: {
    fontSize: 12,
    color: 'var(--text-secondary)',
    lineHeight: 1.5,
    maxWidth: 340,
  },
} as const;
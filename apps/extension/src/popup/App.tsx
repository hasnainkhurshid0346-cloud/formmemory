/**
 * FormMemory Popup — Main App Component
 *
 * Shows a live list of classified fields with:
 * - Canonical type tags
 * - Confidence bars
 * - Action tags
 * - Matched values ("Will fill")
 * - Expandable explanations
 * - Correct button that lets the user override classification
 *
 * Fill Form button triggers a real autofill on the current tab.
 *
 * Navigates to ProfileEditor and SettingsPage sub-views.
 *
 * Stage 22: Routes to AuthPage when signed out, shows user email + sign out.
 */

import React, { useEffect, useState } from 'react';
import {
  ScanSearch,
  User,
  Cloud,
  Settings,
  HelpCircle,
  Sparkles,
  ChevronRight,
  Shield,
  Lock,
  CircleHelp,
  Info,
  Zap,
  Hand,
  HelpingHand,
  X,
  Check,
  AlertCircle,
  Wrench,
  LogOut,
} from 'lucide-react';
import type {
  AutofillAction,
  AutofillDecision,
  CanonicalFieldType,
  FieldClassification,
  FieldDescriptor,
} from '@formmemory/types';
import { CANONICAL_FIELD_LABELS, CANONICAL_FIELD_CATEGORIES } from '@formmemory/types';
import { ProfileEditor } from './pages/ProfileEditor';
import { SettingsPage } from './pages/SettingsPage';
import { AuthPage } from './pages/AuthPage';

// ─── Types ────────────────────────────────────────────────────────────────────

interface BackgroundStatus {
  alive: boolean;
  version: string;
  supabase?: {
    reachable: boolean;
    latencyMs: number | null;
    error: string | null;
  };
}

type ConnectionStatus = 'connecting' | 'connected' | 'error';
type ViewName = 'main' | 'profile' | 'settings';
type AuthStatusValue = 'unknown' | 'signed_out' | 'email_unverified' | 'signed_in';

interface AuthUserInfo {
  id: string;
  email: string;
  emailConfirmed: boolean;
}

interface DetectedFieldsState {
  fields: FieldDescriptor[];
  classifications: FieldClassification[];
  decisions: AutofillDecision[];
  domain: string;
  detectedAt: number | null;
}

interface FillResultToast {
  filled: number;
  skipped: number;
  failed: number;
  hasError: boolean;
  message: string;
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App(): React.ReactElement {
  const [currentView, setCurrentView] = useState<ViewName>('main');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [backgroundStatus, setBackgroundStatus] = useState<BackgroundStatus | null>(null);
  const [currentTab, setCurrentTab] = useState<string>('');
  const [detected, setDetected] = useState<DetectedFieldsState>({
    fields: [],
    classifications: [],
    decisions: [],
    domain: '',
    detectedAt: null,
  });
  const [showFieldList, setShowFieldList] = useState(false);
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null);
  const [correctingFieldId, setCorrectingFieldId] = useState<string | null>(null);
  const [fillResult, setFillResult] = useState<FillResultToast | null>(null);
  const [isFilling, setIsFilling] = useState(false);

  // ── Auth state (Stage 22) ──
  const [authStatus, setAuthStatus] = useState<AuthStatusValue>('unknown');
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authSkipped, setAuthSkipped] = useState(false);

  // ── Initial data load + polling ──
  useEffect(() => {
    void checkConnection();
    void getCurrentTab();
    void loadDetectedFields();

    const interval = window.setInterval(() => {
      void loadDetectedFields();
    }, 2000);

    return () => window.clearInterval(interval);
  }, []);

  // ── Auto-dismiss fill result toast ──
  useEffect(() => {
    if (!fillResult) return;
    const t = window.setTimeout(() => setFillResult(null), 4000);
    return () => window.clearTimeout(t);
  }, [fillResult]);

  // ── Auth: load status on mount + listen for changes ──
  useEffect(() => {
    void loadAuthStatus();

    function handleAuthMessage(message: unknown): void {
      const msg = message as {
        type?: string;
        payload?: {
          status?: AuthStatusValue;
          user?: AuthUserInfo | null;
        };
      };
      if (msg.type === 'AUTH_STATE_CHANGED' && msg.payload) {
        setAuthStatus(msg.payload.status ?? 'signed_out');
        setAuthUser(msg.payload.user ?? null);
      }
    }

    chrome.runtime.onMessage.addListener(handleAuthMessage);
    return () => chrome.runtime.onMessage.removeListener(handleAuthMessage);
  }, []);

  async function loadAuthStatus(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'AUTH_STATUS_REQUEST' });
      const typed = response as {
        success: boolean;
        data?: {
          status: AuthStatusValue;
          user: AuthUserInfo | null;
        };
      };
      if (typed.success && typed.data) {
        setAuthStatus(typed.data.status);
        setAuthUser(typed.data.user);
      } else {
        setAuthStatus('signed_out');
      }
    } catch {
      setAuthStatus('signed_out');
    }
  }

  async function handleSignOut(): Promise<void> {
    try {
      await chrome.runtime.sendMessage({ type: 'AUTH_SIGN_OUT' });
      setAuthStatus('signed_out');
      setAuthUser(null);
      setAuthSkipped(false);
    } catch {
      // Ignore
    }
  }

  async function checkConnection(): Promise<void> {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'PING' });
      const typedResponse = response as { success: boolean; data?: BackgroundStatus };

      if (typedResponse.success && typedResponse.data) {
        setBackgroundStatus(typedResponse.data);
        setConnectionStatus('connected');
      } else {
        setConnectionStatus('error');
      }
    } catch {
      setConnectionStatus('error');
    }
  }

  async function getCurrentTab(): Promise<void> {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });
      if (tab?.url) {
        const url = new URL(tab.url);
        setCurrentTab(url.hostname.replace(/^www\./, ''));
      }
    } catch {
      setCurrentTab('Unknown');
    }
  }

  async function loadDetectedFields(): Promise<void> {
    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });

      if (!tab?.id) return;

      const response = await chrome.runtime.sendMessage({
        type: 'GET_DETECTED_FIELDS',
        payload: { tabId: tab.id },
      });

      const typedResponse = response as {
        success: boolean;
        data?: DetectedFieldsState;
      };

      if (typedResponse.success && typedResponse.data) {
        setDetected(typedResponse.data);
      }
    } catch {
      // ignore
    }
  }

  async function handleFillForm(): Promise<void> {
    setIsFilling(true);
    setFillResult(null);

    try {
      const [tab] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true,
      });

      if (!tab?.id) {
        setFillResult({
          filled: 0,
          skipped: 0,
          failed: 0,
          hasError: true,
          message: 'No active tab',
        });
        return;
      }

      const response = await chrome.tabs.sendMessage(tab.id, {
        type: 'FILL_FORM_REQUEST',
        payload: { mode: 'all', tabId: tab.id },
      });

      const typed = response as {
        success: boolean;
        data?: { summary: { filled: number; skipped: number; failed: number } };
        error?: string;
      };

      if (typed.success && typed.data) {
        const { filled, skipped, failed } = typed.data.summary;
        const message =
          filled === 0
            ? 'No fields were filled'
            : `Filled ${filled} ${filled === 1 ? 'field' : 'fields'}`;

        setFillResult({
          filled,
          skipped,
          failed,
          hasError: failed > 0 && filled === 0,
          message,
        });
      } else {
        setFillResult({
          filled: 0,
          skipped: 0,
          failed: 0,
          hasError: true,
          message: typed.error ?? 'Fill request failed',
        });
      }
    } catch (error) {
      setFillResult({
        filled: 0,
        skipped: 0,
        failed: 0,
        hasError: true,
        message: error instanceof Error ? error.message : 'Fill failed',
      });
    } finally {
      setIsFilling(false);
    }
  }

  async function handleCorrectClassification(
    field: FieldDescriptor,
    classification: FieldClassification,
    correctedField: CanonicalFieldType
  ): Promise<void> {
    const label = field.label ?? field.htmlName ?? field.htmlId ?? '';
    if (!label) return;

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'CORRECT_FIELD_CLASSIFICATION',
        payload: {
          domain: field.domain,
          label,
          originalClassification: classification.canonicalField,
          correctedField,
        },
      });

      const typed = response as { success: boolean };
      if (typed.success) {
        setCorrectingFieldId(null);
        void loadDetectedFields();
      }
    } catch {
      // ignore — visible via console
    }
  }

  // ── Auth routing (must come BEFORE view routing) ──

  // Still loading auth state — show minimal loading shell
  if (authStatus === 'unknown') {
    return (
      <div style={styles.loadingShell}>
        <div style={styles.loadingText}>Loading…</div>
      </div>
    );
  }

  // Signed out and hasn't skipped — show auth page
  if (authStatus === 'signed_out' && !authSkipped) {
    return (
      <AuthPage
        onAuthenticated={() => {
          void loadAuthStatus();
        }}
        onSkip={() => setAuthSkipped(true)}
      />
    );
  }

  // ── View routing (existing) ──

  if (currentView === 'profile') {
    return <ProfileEditor onClose={() => setCurrentView('main')} />;
  }

  if (currentView === 'settings') {
    return <SettingsPage onClose={() => setCurrentView('main')} />;
  }

  const totalFields = detected.fields.length;
  const sensitiveCount = detected.classifications.filter((c) => c.isSensitive).length;
  const actionableCount = detected.decisions.filter((d) => d.action !== 'skip').length;
  const recognizedCount = detected.classifications.filter(
    (c) => c.canonicalField !== 'UNKNOWN' && !c.isSensitive
  ).length;
  const withValueCount = detected.decisions.filter(
    (d) => d.fieldMatch.matchedValue !== null && d.action !== 'skip'
  ).length;

  return (
    <div className="fade-in" style={styles.container}>
      <Header
        connectionStatus={connectionStatus}
        supabaseReachable={backgroundStatus?.supabase?.reachable ?? null}
        userEmail={authUser?.email ?? null}
      />

      <div style={styles.content}>
        <CurrentSiteCard domain={currentTab} />

        <SectionLabel>Status</SectionLabel>

        <div style={styles.statusList}>
          {totalFields > 0 ? (
            <StatusRow
              icon={<ScanSearch size={16} strokeWidth={1.8} />}
              iconTint={recognizedCount > 0 ? 'brand' : 'neutral'}
              title="Form Detection"
              subtitle={`${actionableCount} actionable · ${recognizedCount} recognized`}
              indicator={recognizedCount > 0 ? 'active' : 'idle'}
              hasChevron
              chevronOpen={showFieldList}
              onClick={() => setShowFieldList((v) => !v)}
            />
          ) : (
            <StatusRow
              icon={<ScanSearch size={16} strokeWidth={1.8} />}
              iconTint="neutral"
              title="Form Detection"
              subtitle="No form detected on this page"
              indicator="idle"
            />
          )}

          <StatusRow
            icon={<User size={16} strokeWidth={1.8} />}
            iconTint="brand"
            title="Personal Profile"
            subtitle="Manage your saved information"
            indicator="active"
            hasChevron
            onClick={() => setCurrentView('profile')}
          />
          <StatusRow
            icon={<Cloud size={16} strokeWidth={1.8} />}
            iconTint={authStatus === 'signed_in' ? 'brand' : 'neutral'}
            title="Sync"
            subtitle={
              authStatus === 'signed_in'
                ? 'Enable in settings'
                : authStatus === 'email_unverified'
                  ? 'Verify email to enable'
                  : 'Sign in to enable'
            }
            indicator={authStatus === 'signed_in' ? 'active' : 'idle'}
            hasChevron
          />
        </div>

        {showFieldList && totalFields > 0 && (
          <FieldList
            fields={detected.fields}
            classifications={detected.classifications}
            decisions={detected.decisions}
            expandedFieldId={expandedFieldId}
            correctingFieldId={correctingFieldId}
            onToggleExpand={(id) =>
              setExpandedFieldId((current) => (current === id ? null : id))
            }
            onStartCorrect={(id) => {
              setCorrectingFieldId(id);
              setExpandedFieldId(null);
            }}
            onCancelCorrect={() => setCorrectingFieldId(null)}
            onSaveCorrection={handleCorrectClassification}
          />
        )}

        {sensitiveCount > 0 && (
          <div style={styles.sensitiveAlert}>
            <Lock size={13} strokeWidth={2} color="var(--brand-600)" />
            <span>
              {sensitiveCount} sensitive {sensitiveCount === 1 ? 'field' : 'fields'} protected
            </span>
          </div>
        )}

        {fillResult && <FillResultBanner result={fillResult} />}

        <div style={styles.actions}>
          <PrimaryButton
            disabled={withValueCount === 0 || isFilling}
            onClick={handleFillForm}
          >
            <Sparkles size={14} strokeWidth={2} />
            {isFilling
              ? 'Filling…'
              : `Fill Form${withValueCount > 0 ? ` (${withValueCount})` : ''}`}
          </PrimaryButton>
          <SecondaryButton disabled={totalFields === 0}>Review Fields</SecondaryButton>
        </div>

        <PrivacyNotice />
      </div>

      <Footer
        version={backgroundStatus?.version ?? '0.1.0'}
        onSettingsClick={() => setCurrentView('settings')}
        isAuthenticated={authStatus === 'signed_in'}
        onSignOut={() => void handleSignOut()}
      />
    </div>
  );
}

// ─── Fill Result Banner ──────────────────────────────────────────────────────

function FillResultBanner({ result }: { result: FillResultToast }): React.ReactElement {
  const isSuccess = !result.hasError && result.filled > 0;
  const isEmpty = !result.hasError && result.filled === 0;

  const style = result.hasError
    ? styles.resultBannerError
    : isSuccess
      ? styles.resultBannerSuccess
      : styles.resultBannerNeutral;

  const icon = result.hasError ? (
    <AlertCircle size={13} strokeWidth={2} />
  ) : isSuccess ? (
    <Check size={13} strokeWidth={2.4} />
  ) : (
    <Info size={13} strokeWidth={2} />
  );

  return (
    <div style={{ ...styles.resultBanner, ...style }}>
      <span style={styles.resultBannerIcon}>{icon}</span>
      <div style={styles.resultBannerContent}>
        <div style={styles.resultBannerTitle}>{result.message}</div>
        {(result.skipped > 0 || result.failed > 0) && !isEmpty && (
          <div style={styles.resultBannerSubtitle}>
            {result.skipped > 0 && (
              <span>
                {result.skipped} skipped{result.failed > 0 ? ' · ' : ''}
              </span>
            )}
            {result.failed > 0 && <span>{result.failed} failed</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Field List ──────────────────────────────────────────────────────────────

interface FieldListProps {
  fields: FieldDescriptor[];
  classifications: FieldClassification[];
  decisions: AutofillDecision[];
  expandedFieldId: string | null;
  correctingFieldId: string | null;
  onToggleExpand: (id: string) => void;
  onStartCorrect: (id: string) => void;
  onCancelCorrect: () => void;
  onSaveCorrection: (
    field: FieldDescriptor,
    classification: FieldClassification,
    correctedField: CanonicalFieldType
  ) => Promise<void>;
}

function FieldList(props: FieldListProps): React.ReactElement {
  const items = props.classifications
    .map((c, i) => ({
      classification: c,
      field: props.fields[i],
      decision: props.decisions[i],
    }))
    .filter(
      (
        item
      ): item is {
        classification: FieldClassification;
        field: FieldDescriptor;
        decision: AutofillDecision;
      } => item.field !== undefined && item.decision !== undefined
    )
    .sort((a, b) => b.classification.confidence - a.classification.confidence);

  return (
    <div style={styles.fieldList}>
      <div style={styles.fieldListHeader}>Detected fields</div>
      <div style={styles.fieldListItems}>
        {items.map((item) => (
          <FieldListItem
            key={item.classification.fieldDescriptorId}
            field={item.field}
            classification={item.classification}
            decision={item.decision}
            isExpanded={props.expandedFieldId === item.classification.fieldDescriptorId}
            isCorrecting={props.correctingFieldId === item.classification.fieldDescriptorId}
            onToggleExpand={() => props.onToggleExpand(item.classification.fieldDescriptorId)}
            onStartCorrect={() => props.onStartCorrect(item.classification.fieldDescriptorId)}
            onCancelCorrect={props.onCancelCorrect}
            onSaveCorrection={(correctedField) =>
              props.onSaveCorrection(item.field, item.classification, correctedField)
            }
          />
        ))}
      </div>
    </div>
  );
}

interface FieldListItemProps {
  field: FieldDescriptor;
  classification: FieldClassification;
  decision: AutofillDecision;
  isExpanded: boolean;
  isCorrecting: boolean;
  onToggleExpand: () => void;
  onStartCorrect: () => void;
  onCancelCorrect: () => void;
  onSaveCorrection: (correctedField: CanonicalFieldType) => Promise<void>;
}

function FieldListItem(props: FieldListItemProps): React.ReactElement {
  const {
    field,
    classification,
    decision,
    isExpanded,
    isCorrecting,
    onToggleExpand,
    onStartCorrect,
    onCancelCorrect,
    onSaveCorrection,
  } = props;

  const displayName =
    field.label ?? field.placeholder ?? field.htmlName ?? field.htmlId ?? 'Unnamed field';

  const truncatedName =
    displayName.length > 30 ? displayName.slice(0, 28) + '…' : displayName;

  const matchedValue = decision.fieldMatch.matchedValue;
  const truncatedValue = matchedValue
    ? matchedValue.length > 34
      ? matchedValue.slice(0, 32) + '…'
      : matchedValue
    : null;

  const canCorrect = !classification.isSensitive;

  return (
    <div style={styles.fieldListItem}>
      <div style={styles.fieldListItemMain}>
        <div style={styles.fieldListItemName}>{truncatedName}</div>
        <div style={styles.fieldListItemTags}>
          <FieldTypeTag classification={classification} />
          <ActionTag action={decision.action} />
        </div>
      </div>

      {truncatedValue && (
        <div style={styles.matchedValueRow}>
          <span style={styles.matchedValueLabel}>Will fill</span>
          <span style={styles.matchedValueText}>{truncatedValue}</span>
        </div>
      )}

      {canCorrect && (
        <div style={styles.fieldMetaRow}>
          {classification.canonicalField !== 'UNKNOWN' ? (
            <ConfidenceBar confidence={classification.confidence} />
          ) : (
            <div style={{ flex: 1 }} />
          )}
          <div style={styles.fieldMetaButtons}>
            <button onClick={onStartCorrect} style={styles.whyButton} aria-label="Correct">
              <Wrench size={10} strokeWidth={2.5} />
              Correct
            </button>
            {classification.canonicalField !== 'UNKNOWN' && (
              <button onClick={onToggleExpand} style={styles.whyButton} aria-label="Show reasoning">
                {isExpanded ? (
                  <>
                    Hide
                    <X size={10} strokeWidth={2.5} />
                  </>
                ) : (
                  <>
                    <Info size={10} strokeWidth={2.5} />
                    Why?
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {isCorrecting && (
        <CorrectionPicker
          currentField={classification.canonicalField}
          onSelect={onSaveCorrection}
          onCancel={onCancelCorrect}
        />
      )}

      {isExpanded && <ExplanationBlock decision={decision} />}
    </div>
  );
}

// ─── Correction Picker ───────────────────────────────────────────────────────

function CorrectionPicker(props: {
  currentField: CanonicalFieldType | 'UNKNOWN';
  onSelect: (field: CanonicalFieldType) => Promise<void>;
  onCancel: () => void;
}): React.ReactElement {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const fieldsByCategory: Record<string, CanonicalFieldType[]> = {};
  for (const [field, category] of Object.entries(CANONICAL_FIELD_CATEGORIES)) {
    if (!fieldsByCategory[category]) fieldsByCategory[category] = [];
    fieldsByCategory[category]!.push(field as CanonicalFieldType);
  }

  const categoryOrder = [
    'identity',
    'contact',
    'address',
    'education',
    'employment',
    'personal',
    'family',
    'document',
    'custom',
  ];

  const categoryLabels: Record<string, string> = {
    identity: 'Identity',
    contact: 'Contact',
    address: 'Address',
    education: 'Education',
    employment: 'Employment',
    personal: 'Personal',
    family: 'Family & Emergency',
    document: 'Documents',
    custom: 'Custom',
  };

  return (
    <div style={styles.correctionPicker}>
      <div style={styles.correctionHeader}>
        <span>What should this field be?</span>
        <button style={styles.correctionCancel} onClick={props.onCancel}>
          <X size={12} strokeWidth={2.5} />
        </button>
      </div>

      {!selectedCategory ? (
        <div style={styles.correctionCategoryGrid}>
          {categoryOrder.map((cat) => (
            <button
              key={cat}
              style={styles.correctionCategoryButton}
              onClick={() => setSelectedCategory(cat)}
            >
              {categoryLabels[cat] ?? cat}
            </button>
          ))}
        </div>
      ) : (
        <>
          <button
            style={styles.correctionBackButton}
            onClick={() => setSelectedCategory(null)}
          >
            ← Back to categories
          </button>
          <div style={styles.correctionFieldGrid}>
            {(fieldsByCategory[selectedCategory] ?? []).map((f) => (
              <button
                key={f}
                style={{
                  ...styles.correctionFieldButton,
                  ...(f === props.currentField ? styles.correctionFieldButtonActive : {}),
                }}
                onClick={() => void props.onSelect(f)}
              >
                {CANONICAL_FIELD_LABELS[f] ?? f}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Explanation Block ───────────────────────────────────────────────────────

function ExplanationBlock({ decision }: { decision: AutofillDecision }): React.ReactElement {
  const explanation = decision.explanation;

  return (
    <div style={styles.explanationBlock}>
      <div style={styles.explanationRow}>
        <span style={styles.explanationLabel}>Field</span>
        <span style={styles.explanationValue}>{explanation.fieldLabel}</span>
      </div>
      <div style={styles.explanationRow}>
        <span style={styles.explanationLabel}>Understood as</span>
        <span style={styles.explanationValue}>{explanation.canonicalFieldLabel}</span>
      </div>
      <div style={styles.explanationRow}>
        <span style={styles.explanationLabel}>Confidence</span>
        <span style={styles.explanationValue}>
          {Math.round(explanation.confidence * 100)}% (
          {formatConfidenceLevel(explanation.confidenceLevel)})
        </span>
      </div>
      {explanation.classificationReasons.length > 0 && (
        <div style={styles.explanationReasons}>
          <div style={styles.explanationLabel}>Because</div>
          <ul style={styles.explanationList}>
            {explanation.classificationReasons.map((reason, i) => (
              <li key={i} style={styles.explanationListItem}>
                {reason}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div style={styles.explanationRow}>
        <span style={styles.explanationLabel}>Decision</span>
        <span style={styles.explanationValue}>{explanation.selectionReason}</span>
      </div>
    </div>
  );
}

function formatConfidenceLevel(level: string): string {
  switch (level) {
    case 'very_high':
      return 'Very high';
    case 'high':
      return 'High';
    case 'medium':
      return 'Medium';
    default:
      return 'Low';
  }
}

// ─── Tags ────────────────────────────────────────────────────────────────────

function FieldTypeTag({
  classification,
}: {
  classification: FieldClassification;
}): React.ReactElement {
  if (classification.isSensitive) {
    return (
      <span style={{ ...styles.fieldTag, ...styles.fieldTagSensitive }}>
        <Lock size={9} strokeWidth={2.5} />
        Protected
      </span>
    );
  }

  if (classification.canonicalField === 'UNKNOWN') {
    return (
      <span style={{ ...styles.fieldTag, ...styles.fieldTagUnknown }}>
        <CircleHelp size={9} strokeWidth={2.5} />
        Unknown
      </span>
    );
  }

  const label =
    CANONICAL_FIELD_LABELS[classification.canonicalField as CanonicalFieldType] ??
    classification.canonicalField;

  return <span style={{ ...styles.fieldTag, ...styles.fieldTagRecognized }}>{label}</span>;
}

function ActionTag({ action }: { action: AutofillAction }): React.ReactElement | null {
  const config: Record<
    AutofillAction,
    { label: string; icon: React.ReactNode; style: React.CSSProperties } | null
  > = {
    autofill: {
      label: 'Autofill',
      icon: <Zap size={9} strokeWidth={2.5} />,
      style: styles.actionTagAutofill,
    },
    suggest: {
      label: 'Suggest',
      icon: <HelpingHand size={9} strokeWidth={2.5} />,
      style: styles.actionTagSuggest,
    },
    ask: {
      label: 'Ask',
      icon: <Hand size={9} strokeWidth={2.5} />,
      style: styles.actionTagAsk,
    },
    skip: null,
  };

  const entry = config[action];
  if (!entry) return null;

  return (
    <span style={{ ...styles.fieldTag, ...entry.style }}>
      {entry.icon}
      {entry.label}
    </span>
  );
}

function ConfidenceBar({ confidence }: { confidence: number }): React.ReactElement {
  const percentage = Math.round(confidence * 100);
  const color =
    confidence >= 0.9
      ? 'var(--success-500)'
      : confidence >= 0.7
        ? 'var(--brand-500)'
        : 'var(--warning-500)';

  return (
    <div style={styles.confidenceRow}>
      <div style={styles.confidenceBarTrack}>
        <div
          style={{
            ...styles.confidenceBarFill,
            width: `${percentage}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <span style={{ ...styles.confidenceText, color }}>{percentage}%</span>
    </div>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────

function Header({
  connectionStatus,
  supabaseReachable,
  userEmail,
}: {
  connectionStatus: ConnectionStatus;
  supabaseReachable: boolean | null;
  userEmail: string | null;
}): React.ReactElement {
  return (
    <header style={styles.header}>
      <div style={styles.headerLeft}>
        <LogoMark />
        <div style={styles.headerText}>
          <div style={styles.headerTitle}>FormMemory</div>
          <div style={styles.headerSubtitle}>
            {userEmail ? truncateEmail(userEmail) : 'Privacy-first autofill'}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        <ConnectionBadge status={connectionStatus} />
        {connectionStatus === 'connected' && supabaseReachable !== null && (
          <CloudBadge reachable={supabaseReachable} />
        )}
      </div>
    </header>
  );
}

function truncateEmail(email: string): string {
  if (email.length <= 24) return email;
  const parts = email.split('@');
  const local = parts[0];
  const domain = parts[1];
  if (!local || !domain) return email.slice(0, 22) + '…';
  return `${local.slice(0, 8)}…@${domain}`;
}

function LogoMark(): React.ReactElement {
  return (
    <div style={styles.logoMark}>
      <div style={styles.logoInner}>
        <span style={styles.logoText}>FM</span>
      </div>
    </div>
  );
}

function ConnectionBadge({ status }: { status: ConnectionStatus }): React.ReactElement {
  const config = {
    connecting: { color: '#B54708', bg: '#FFFAEB', border: '#FEDF89', label: 'Connecting' },
    connected: { color: '#067647', bg: '#ECFDF3', border: '#ABEFC6', label: 'Active' },
    error: { color: '#B42318', bg: '#FEF3F2', border: '#FECDCA', label: 'Error' },
  }[status];

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        backgroundColor: config.bg,
        color: config.color,
        fontSize: 11,
        fontWeight: 500,
        padding: '3px 8px 3px 6px',
        borderRadius: 'var(--radius-full)',
        border: `1px solid ${config.border}`,
      }}
    >
      <span
        className={status === 'connecting' ? 'pulse-dot' : ''}
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: config.color,
        }}
      />
      {config.label}
    </div>
  );
}

function CloudBadge({ reachable }: { reachable: boolean }): React.ReactElement {
  const config = reachable
    ? { color: 'var(--brand-700)', bg: 'var(--brand-50)', border: 'var(--brand-200)', label: 'Cloud' }
    : { color: '#B54708', bg: '#FFFAEB', border: '#FEDF89', label: 'Offline' };

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        backgroundColor: config.bg,
        color: config.color,
        fontSize: 10,
        fontWeight: 600,
        padding: '2px 7px',
        borderRadius: 'var(--radius-full)',
        border: `1px solid ${config.border}`,
        letterSpacing: '0.02em',
      }}
    >
      <span
        style={{
          width: 5,
          height: 5,
          borderRadius: '50%',
          backgroundColor: config.color,
        }}
      />
      {config.label}
    </div>
  );
}

// ─── Current Site Card ───────────────────────────────────────────────────────

function CurrentSiteCard({ domain }: { domain: string }): React.ReactElement {
  return (
    <div style={styles.siteCard}>
      <div style={styles.siteCardIcon}>
        <Shield size={14} strokeWidth={2} color="var(--brand-600)" />
      </div>
      <div style={styles.siteCardContent}>
        <div style={styles.siteCardLabel}>Active on</div>
        <div style={styles.siteCardDomain}>{domain || 'this page'}</div>
      </div>
      <button style={styles.siteCardAction}>
        <ChevronRight size={14} strokeWidth={2} color="var(--text-tertiary)" />
      </button>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div style={styles.sectionLabel}>{children}</div>;
}

// ─── Status Row ──────────────────────────────────────────────────────────────

interface StatusRowProps {
  icon: React.ReactNode;
  iconTint: 'brand' | 'neutral';
  title: string;
  subtitle: string;
  indicator: 'idle' | 'active' | 'error';
  hasChevron?: boolean;
  onClick?: () => void;
  chevronOpen?: boolean;
}

function StatusRow(props: StatusRowProps): React.ReactElement {
  const {
    icon,
    iconTint,
    title,
    subtitle,
    indicator,
    hasChevron = false,
    onClick,
    chevronOpen = false,
  } = props;

  const [isHovered, setIsHovered] = useState(false);

  const indicatorColor = {
    idle: 'var(--neutral-300)',
    active: 'var(--success-500)',
    error: 'var(--error-500)',
  }[indicator];

  const iconBgStyle =
    iconTint === 'brand'
      ? {
          backgroundColor: 'var(--brand-50)',
          color: 'var(--brand-600)',
          border: '1px solid var(--brand-100)',
        }
      : {
          backgroundColor: 'var(--neutral-50)',
          color: 'var(--text-secondary)',
          border: '1px solid var(--border-subtle)',
        };

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        ...styles.statusRow,
        backgroundColor: isHovered ? 'var(--bg-hover)' : 'transparent',
        cursor: onClick ? 'pointer' : 'default',
      }}
    >
      <div style={{ ...styles.statusRowIcon, ...iconBgStyle }}>{icon}</div>

      <div style={styles.statusRowContent}>
        <div style={styles.statusRowTitle}>{title}</div>
        <div style={styles.statusRowSubtitle}>{subtitle}</div>
      </div>

      {hasChevron ? (
        <ChevronRight
          size={14}
          strokeWidth={2}
          color="var(--text-quaternary)"
          style={{
            transition: 'transform var(--duration-fast) var(--ease-out)',
            transform: chevronOpen
              ? 'rotate(90deg)'
              : isHovered
                ? 'translateX(2px)'
                : 'translateX(0)',
          }}
        />
      ) : (
        <div
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            backgroundColor: indicatorColor,
          }}
        />
      )}
    </button>
  );
}

// ─── Buttons ─────────────────────────────────────────────────────────────────

function PrimaryButton({
  children,
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
}): React.ReactElement {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      disabled={disabled}
      style={{
        ...styles.primaryButton,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transform: !disabled && isHovered ? 'translateY(-1px)' : 'translateY(0)',
        boxShadow:
          !disabled && isHovered
            ? '0 4px 12px -2px rgba(105, 56, 239, 0.35)'
            : 'var(--shadow-brand)',
      }}
    >
      {children}
    </button>
  );
}

function SecondaryButton({
  children,
  disabled = false,
}: {
  children: React.ReactNode;
  disabled?: boolean;
}): React.ReactElement {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      disabled={disabled}
      style={{
        ...styles.secondaryButton,
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        backgroundColor: !disabled && isHovered ? 'var(--bg-hover)' : 'var(--bg-surface)',
      }}
    >
      {children}
    </button>
  );
}

function PrivacyNotice(): React.ReactElement {
  return (
    <div style={styles.privacyNotice}>
      <Shield size={12} strokeWidth={2} color="var(--brand-500)" />
      <span>Passwords, payment fields, and OTPs are never captured</span>
    </div>
  );
}

// ─── Footer ──────────────────────────────────────────────────────────────────

function Footer({
  version,
  onSettingsClick,
  isAuthenticated,
  onSignOut,
}: {
  version: string;
  onSettingsClick: () => void;
  isAuthenticated: boolean;
  onSignOut: () => void;
}): React.ReactElement {
  return (
    <footer style={styles.footer}>
      <div style={styles.footerVersion}>
        <span style={{ color: 'var(--text-quaternary)' }}>Version</span>
        <span style={{ color: 'var(--text-tertiary)', fontWeight: 500 }}>{version}</span>
      </div>
      <div style={styles.footerActions}>
        {isAuthenticated && (
          <FooterIconButton onClick={onSignOut} title="Sign out">
            <LogOut size={13} strokeWidth={1.8} />
          </FooterIconButton>
        )}
        <FooterIconButton>
          <HelpCircle size={13} strokeWidth={1.8} />
        </FooterIconButton>
        <FooterIconButton onClick={onSettingsClick}>
          <Settings size={13} strokeWidth={1.8} />
        </FooterIconButton>
      </div>
    </footer>
  );
}

function FooterIconButton({
  children,
  onClick,
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  title?: string;
}): React.ReactElement {
  const [isHovered, setIsHovered] = useState(false);
  return (
    <button
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      title={title}
      style={{
        ...styles.footerIconButton,
        backgroundColor: isHovered ? 'var(--bg-hover)' : 'transparent',
        color: isHovered ? 'var(--text-primary)' : 'var(--text-tertiary)',
      }}
    >
      {children}
    </button>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  container: {
    width: '100%',
    minHeight: 520,
    display: 'flex',
    flexDirection: 'column' as const,
    backgroundColor: 'var(--bg-app)',
  },
  loadingShell: {
    width: '100%',
    minHeight: 520,
    backgroundColor: 'var(--bg-app)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: 'var(--text-tertiary)',
    fontSize: 12,
    fontWeight: 500,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 16px 14px',
    backgroundColor: 'var(--bg-surface)',
    borderBottom: '1px solid var(--border-subtle)',
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 10 },
  headerText: { display: 'flex', flexDirection: 'column' as const },
  headerTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--text-primary)',
    lineHeight: 1.2,
    letterSpacing: '-0.02em',
  },
  headerSubtitle: {
    fontSize: 11,
    color: 'var(--text-tertiary)',
    lineHeight: 1.3,
    marginTop: 2,
    fontWeight: 400,
  },
  logoMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    padding: 1.5,
    background: 'linear-gradient(135deg, var(--brand-500) 0%, var(--brand-700) 100%)',
    boxShadow: 'var(--shadow-brand)',
    flexShrink: 0,
  },
  logoInner: {
    width: '100%',
    height: '100%',
    borderRadius: 8.5,
    background: 'linear-gradient(135deg, var(--brand-500) 0%, var(--brand-600) 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 11, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.03em' },
  content: {
    flex: 1,
    padding: '16px 12px 12px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  siteCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 12px',
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xs)',
    marginBottom: 20,
  },
  siteCardIcon: {
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-sm)',
    background: 'linear-gradient(135deg, var(--brand-50) 0%, var(--brand-100) 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    border: '1px solid var(--brand-100)',
  },
  siteCardContent: { flex: 1, minWidth: 0 },
  siteCardLabel: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 500,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    lineHeight: 1.2,
  },
  siteCardDomain: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text-primary)',
    letterSpacing: '-0.01em',
    marginTop: 2,
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden' as const,
    textOverflow: 'ellipsis' as const,
  },
  siteCardAction: {
    width: 24,
    height: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    flexShrink: 0,
  },
  sectionLabel: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    padding: '0 4px 8px',
  },
  statusList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 2,
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    padding: 4,
    boxShadow: 'var(--shadow-xs)',
  },
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 10px',
    borderRadius: 'var(--radius-md)',
    transition: 'background-color var(--duration-fast) var(--ease-out)',
    width: '100%',
    textAlign: 'left' as const,
    border: 'none',
    background: 'none',
  },
  statusRowIcon: {
    width: 32,
    height: 32,
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  statusRowContent: { flex: 1, minWidth: 0 },
  statusRowTitle: {
    fontSize: 13,
    fontWeight: 550,
    color: 'var(--text-primary)',
    letterSpacing: '-0.005em',
    lineHeight: 1.3,
  },
  statusRowSubtitle: {
    fontSize: 11.5,
    color: 'var(--text-tertiary)',
    marginTop: 2,
    lineHeight: 1.35,
  },
  sensitiveAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    marginTop: 12,
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    fontSize: 12,
    color: 'var(--brand-700)',
    fontWeight: 500,
    letterSpacing: '-0.005em',
  },
  actions: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
    marginTop: 20,
  },
  primaryButton: {
    width: '100%',
    padding: '11px 16px',
    borderRadius: 'var(--radius-md)',
    background: 'linear-gradient(180deg, var(--brand-500) 0%, var(--brand-600) 100%)',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '-0.005em',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    transition:
      'transform var(--duration-fast) var(--ease-out), box-shadow var(--duration-fast) var(--ease-out)',
    boxShadow: 'var(--shadow-brand)',
    border: 'none',
  },
  secondaryButton: {
    width: '100%',
    padding: '10px 16px',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--bg-surface)',
    color: 'var(--text-secondary)',
    fontSize: 13,
    fontWeight: 500,
    letterSpacing: '-0.005em',
    border: '1px solid var(--border-default)',
    transition: 'background-color var(--duration-fast) var(--ease-out)',
  },
  privacyNotice: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 12px',
    marginTop: 16,
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    fontSize: 11,
    color: 'var(--brand-700)',
    fontWeight: 500,
    letterSpacing: '-0.005em',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px 10px 16px',
    borderTop: '1px solid var(--border-subtle)',
    backgroundColor: 'var(--bg-surface)',
  },
  footerVersion: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 },
  footerActions: { display: 'flex', alignItems: 'center', gap: 2 },
  footerIconButton: {
    width: 28,
    height: 28,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-sm)',
    transition: 'all var(--duration-fast) var(--ease-out)',
    border: 'none',
    background: 'none',
    cursor: 'pointer',
  },
  fieldList: {
    marginTop: 8,
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--border-default)',
    borderRadius: 'var(--radius-lg)',
    boxShadow: 'var(--shadow-xs)',
    overflow: 'hidden' as const,
  },
  fieldListHeader: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    padding: '10px 12px 8px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  fieldListItems: {
    maxHeight: 320,
    overflowY: 'auto' as const,
  },
  fieldListItem: {
    padding: '10px 12px',
    borderBottom: '1px solid var(--border-subtle)',
  },
  fieldListItemMain: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldListItemName: {
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--text-primary)',
    letterSpacing: '-0.005em',
    flex: 1,
    minWidth: 0,
    overflow: 'hidden' as const,
    textOverflow: 'ellipsis' as const,
    whiteSpace: 'nowrap' as const,
  },
  fieldListItemTags: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  fieldMetaRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
  },
  fieldMetaButtons: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  whyButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    fontSize: 10,
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    padding: '2px 6px',
    borderRadius: 'var(--radius-sm)',
    letterSpacing: '-0.005em',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    flexShrink: 0,
    transition: 'background-color var(--duration-fast) var(--ease-out)',
  },
  fieldTag: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 3,
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 6px',
    borderRadius: 'var(--radius-full)',
    letterSpacing: '-0.005em',
    flexShrink: 0,
  },
  fieldTagRecognized: {
    backgroundColor: 'var(--brand-50)',
    color: 'var(--brand-700)',
    border: '1px solid var(--brand-100)',
  },
  fieldTagUnknown: {
    backgroundColor: 'var(--neutral-50)',
    color: 'var(--text-tertiary)',
    border: '1px solid var(--border-subtle)',
  },
  fieldTagSensitive: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    border: '1px solid #FECDCA',
  },
  actionTagAutofill: {
    backgroundColor: '#ECFDF3',
    color: '#067647',
    border: '1px solid #ABEFC6',
  },
  actionTagSuggest: {
    backgroundColor: 'var(--brand-50)',
    color: 'var(--brand-700)',
    border: '1px solid var(--brand-200)',
  },
  actionTagAsk: {
    backgroundColor: '#FFFAEB',
    color: '#B54708',
    border: '1px solid #FEDF89',
  },
  confidenceRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  confidenceBarTrack: {
    flex: 1,
    height: 3,
    backgroundColor: 'var(--neutral-100)',
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden' as const,
  },
  confidenceBarFill: {
    height: '100%',
    transition: 'width var(--duration-base) var(--ease-out)',
  },
  confidenceText: {
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: '-0.005em',
    minWidth: 26,
    textAlign: 'right' as const,
  },
  explanationBlock: {
    marginTop: 8,
    padding: '10px 12px',
    backgroundColor: 'var(--neutral-50)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-subtle)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
  },
  explanationRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    fontSize: 11,
  },
  explanationLabel: {
    fontSize: 10,
    color: 'var(--text-tertiary)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
    minWidth: 90,
    flexShrink: 0,
  },
  explanationValue: {
    fontSize: 11,
    color: 'var(--text-secondary)',
    fontWeight: 500,
    letterSpacing: '-0.005em',
    lineHeight: 1.4,
  },
  explanationReasons: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 4,
  },
  explanationList: {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 3,
  },
  explanationListItem: {
    fontSize: 11,
    color: 'var(--text-secondary)',
    fontWeight: 400,
    lineHeight: 1.4,
    paddingLeft: 12,
    position: 'relative' as const,
    letterSpacing: '-0.005em',
  },
  matchedValueRow: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
    padding: '5px 8px',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-sm)',
  },
  matchedValueLabel: {
    fontSize: 9,
    color: 'var(--brand-700)',
    fontWeight: 700,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    flexShrink: 0,
  },
  matchedValueText: {
    fontSize: 11.5,
    color: 'var(--brand-800)',
    fontWeight: 600,
    letterSpacing: '-0.005em',
    overflow: 'hidden' as const,
    textOverflow: 'ellipsis' as const,
    whiteSpace: 'nowrap' as const,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
  resultBanner: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '10px 12px',
    marginTop: 12,
    borderRadius: 'var(--radius-md)',
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: '-0.005em',
  },
  resultBannerSuccess: {
    backgroundColor: '#ECFDF3',
    color: '#067647',
    border: '1px solid #ABEFC6',
  },
  resultBannerNeutral: {
    backgroundColor: 'var(--neutral-50)',
    color: 'var(--text-secondary)',
    border: '1px solid var(--border-subtle)',
  },
  resultBannerError: {
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    border: '1px solid #FECDCA',
  },
  resultBannerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  resultBannerContent: {
    flex: 1,
    minWidth: 0,
  },
  resultBannerTitle: {
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '-0.005em',
    lineHeight: 1.35,
  },
  resultBannerSubtitle: {
    fontSize: 11,
    opacity: 0.8,
    marginTop: 2,
    fontWeight: 500,
  },
  correctionPicker: {
    marginTop: 8,
    padding: 10,
    backgroundColor: 'var(--bg-surface)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-md)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  },
  correctionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--brand-700)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.06em',
  },
  correctionCancel: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    background: 'none',
    border: 'none',
    color: 'var(--text-tertiary)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
  },
  correctionCategoryGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
  },
  correctionCategoryButton: {
    padding: '7px 10px',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--brand-700)',
    backgroundColor: 'var(--brand-50)',
    border: '1px solid var(--brand-100)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    letterSpacing: '-0.005em',
  },
  correctionBackButton: {
    padding: '4px 6px',
    fontSize: 10,
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    background: 'none',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    alignSelf: 'flex-start' as const,
  },
  correctionFieldGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 4,
    maxHeight: 200,
    overflowY: 'auto' as const,
  },
  correctionFieldButton: {
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--text-primary)',
    backgroundColor: 'var(--neutral-50)',
    border: '1px solid var(--border-subtle)',
    borderRadius: 'var(--radius-sm)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    letterSpacing: '-0.005em',
  },
  correctionFieldButtonActive: {
    backgroundColor: 'var(--brand-50)',
    borderColor: 'var(--brand-200)',
    color: 'var(--brand-700)',
  },
} as const;
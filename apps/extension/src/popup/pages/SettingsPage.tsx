/**
 * SettingsPage
 *
 * Controls all 8 UserPreferences fields:
 *   - autofillMode         (radio/segmented)
 *   - learningEnabled      (toggle)
 *   - formRecoveryEnabled  (toggle)
 *   - recoveryExpirationHours (number input)
 *   - syncEnabled          (toggle — shows "sign in required" for now)
 *   - safeMode             (toggle)
 *   - aiEnabled            (toggle — shows "coming soon")
 *   - debugMode            (toggle)
 *
 * Reads via GET_SETTINGS, writes via UPDATE_SETTINGS.
 * Listens for SETTINGS_UPDATED broadcasts so changes
 * from other contexts reflect immediately.
 */

import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft,
  Sparkles,
  Brain,
  RotateCcw,
  Cloud,
  Shield,
  Cpu,
  Wrench,
  Clock,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type { UserPreferences } from "@formmemory/types";

// ─── Props ────────────────────────────────────────────────────────────────────

interface SettingsPageProps {
  onClose: () => void;
}

// ─── Default Settings ─────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: UserPreferences = {
  autofillMode: "suggest",
  learningEnabled: true,
  formRecoveryEnabled: true,
  recoveryExpirationHours: 24,
  syncEnabled: false,
  safeMode: false,
  aiEnabled: false,
  debugMode: false,
};

// ─── Main Component ───────────────────────────────────────────────────────────

export function SettingsPage({
  onClose,
}: SettingsPageProps): React.ReactElement {
  const [settings, setSettings] = useState<UserPreferences>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ── Load settings on mount ──────────────────────────────────────────────────

  const loadSettings = useCallback(async () => {
    try {
      const response = await chrome.runtime.sendMessage({
        type: "GET_SETTINGS",
      });
      const typed = response as { success: boolean; data?: UserPreferences };
      if (typed.success && typed.data) {
        setSettings(typed.data);
      }
    } catch (error) {
      setErrorMessage("Could not load settings.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  // ── Listen for SETTINGS_UPDATED broadcasts ──────────────────────────────────

  useEffect(() => {
    function handleMessage(message: unknown): void {
      const msg = message as {
        type?: string;
        payload?: { settings?: UserPreferences };
      };
      if (msg.type === "SETTINGS_UPDATED" && msg.payload?.settings) {
        setSettings(msg.payload.settings);
      }
    }
    chrome.runtime.onMessage.addListener(handleMessage);
    return () => chrome.runtime.onMessage.removeListener(handleMessage);
  }, []);

  // ── Auto-clear "saved" status ───────────────────────────────────────────────

  useEffect(() => {
    if (saveStatus === "saved") {
      const t = window.setTimeout(() => setSaveStatus("idle"), 2000);
      return () => window.clearTimeout(t);
    }
  }, [saveStatus]);

  // ── Update a single setting ─────────────────────────────────────────────────

  async function updateSetting<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K],
  ): Promise<void> {
    // Optimistic update
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaveStatus("saving");
    setErrorMessage(null);

    try {
      const response = await chrome.runtime.sendMessage({
        type: "UPDATE_SETTINGS",
        payload: { [key]: value },
      });

      const typed = response as {
        success: boolean;
        data?: UserPreferences;
        error?: string;
      };

      if (typed.success && typed.data) {
        setSettings(typed.data);
        setSaveStatus("saved");
      } else {
        // Revert optimistic update
        void loadSettings();
        setSaveStatus("error");
        setErrorMessage(typed.error ?? "Failed to save setting.");
      }
    } catch {
      void loadSettings();
      setSaveStatus("error");
      setErrorMessage("Connection error. Setting not saved.");
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="fade-in" style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        <button onClick={onClose} style={styles.backButton} aria-label="Back">
          <ArrowLeft size={16} strokeWidth={2} />
        </button>
        <div style={styles.headerCenter}>
          <div style={styles.headerTitle}>Settings</div>
          <div style={styles.headerSubtitle}>Customize Fyllo</div>
        </div>
        <SaveIndicator status={saveStatus} />
      </header>

      {/* Scrollable content */}
      <div style={styles.content}>
        {isLoading ? (
          <LoadingState />
        ) : (
          <>
            {errorMessage && (
              <ErrorBanner
                message={errorMessage}
                onDismiss={() => setErrorMessage(null)}
              />
            )}

            {/* ── Autofill Mode ── */}
            <SettingsSection
              title="Autofill"
              icon={<Sparkles size={14} strokeWidth={2} />}
            >
              <div style={styles.settingItem}>
                <div style={styles.settingInfo}>
                  <div style={styles.settingLabel}>Fill mode</div>
                  <div style={styles.settingDescription}>
                    How Fyllo fills form fields
                  </div>
                </div>
              </div>
              <AutofillModeSelector
                value={settings.autofillMode}
                onChange={(mode) => void updateSetting("autofillMode", mode)}
              />
              <ModeDescription mode={settings.autofillMode} />
            </SettingsSection>

            {/* ── Learning ── */}
            <SettingsSection
              title="Learning"
              icon={<Brain size={14} strokeWidth={2} />}
            >
              <ToggleSetting
                label="Learn from forms"
                description="Offer to save new values you type"
                checked={settings.learningEnabled}
                onChange={(v) => void updateSetting("learningEnabled", v)}
              />
            </SettingsSection>

            {/* ── Form Recovery ── */}
            <SettingsSection
              title="Form Recovery"
              icon={<RotateCcw size={14} strokeWidth={2} />}
            >
              <ToggleSetting
                label="Remember form sessions"
                description="Restore filled forms after crashes or reloads"
                checked={settings.formRecoveryEnabled}
                onChange={(v) => void updateSetting("formRecoveryEnabled", v)}
              />

              {settings.formRecoveryEnabled && (
                <ExpirationSetting
                  value={settings.recoveryExpirationHours}
                  onChange={(v) =>
                    void updateSetting("recoveryExpirationHours", v)
                  }
                />
              )}
            </SettingsSection>

            {/* ── Privacy & Safety ── */}
            <SettingsSection
              title="Privacy & Safety"
              icon={<Shield size={14} strokeWidth={2} />}
            >
              <ToggleSetting
                label="Safe mode"
                description="Every fill requires manual approval"
                checked={settings.safeMode}
                onChange={(v) => void updateSetting("safeMode", v)}
                accentColor="var(--success-500)"
              />
            </SettingsSection>

            {/* ── Sync ── */}
            <SettingsSection
              title="Sync"
              icon={<Cloud size={14} strokeWidth={2} />}
            >
              <SyncSection />
            </SettingsSection>

            {/* ── AI ── */}
            <SettingsSection
              title="Intelligence"
              icon={<Cpu size={14} strokeWidth={2} />}
            >
              <ToggleSetting
                label="AI classification"
                description="Use AI to understand unusual field labels. Requires sign-in. Only field metadata is sent — never your values."
                checked={settings.aiEnabled}
                onChange={(v) => void updateSetting("aiEnabled", v)}
              />
            </SettingsSection>

            {/* ── Developer ── */}
            <SettingsSection
              title="Developer"
              icon={<Wrench size={14} strokeWidth={2} />}
            >
              <ToggleSetting
                label="Debug mode"
                description="Show classification details on detected fields"
                checked={settings.debugMode}
                onChange={(v) => void updateSetting("debugMode", v)}
              />
            </SettingsSection>

            {/* Privacy notice */}
            <div style={styles.privacyFooter}>
              <Shield size={11} strokeWidth={2} color="var(--brand-500)" />
              <span>
                Passwords, payment fields, and OTPs are never captured —
                regardless of these settings.
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Autofill Mode Selector ───────────────────────────────────────────────────

type AutofillMode = UserPreferences["autofillMode"];

interface AutofillModeSelectorProps {
  value: AutofillMode;
  onChange: (mode: AutofillMode) => void;
}

const MODES: { value: AutofillMode; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "suggest", label: "Suggest" },
  { value: "smart", label: "Smart" },
];

function AutofillModeSelector({
  value,
  onChange,
}: AutofillModeSelectorProps): React.ReactElement {
  return (
    <div style={styles.modeSelector}>
      {MODES.map((mode) => {
        const isActive = value === mode.value;
        return (
          <button
            key={mode.value}
            onClick={() => onChange(mode.value)}
            style={{
              ...styles.modeButton,
              ...(isActive
                ? styles.modeButtonActive
                : styles.modeButtonInactive),
            }}
          >
            {mode.label}
          </button>
        );
      })}
    </div>
  );
}

function ModeDescription({ mode }: { mode: AutofillMode }): React.ReactElement {
  const descriptions: Record<AutofillMode, string> = {
    manual:
      "You click Fill Form to apply suggestions. Nothing fills automatically.",
    suggest:
      "FormMemory shows inline suggestions next to fields. You click to apply each one.",
    smart:
      "High-confidence fields fill automatically. Lower-confidence fields show suggestions.",
  };

  return <div style={styles.modeDescription}>{descriptions[mode]}</div>;
}

// ─── Expiration Setting ───────────────────────────────────────────────────────

interface ExpirationSettingProps {
  value: number;
  onChange: (hours: number) => void;
}

const EXPIRATION_OPTIONS = [
  { label: "1 hour", value: 1 },
  { label: "6 hours", value: 6 },
  { label: "12 hours", value: 12 },
  { label: "24 hours", value: 24 },
  { label: "48 hours", value: 48 },
  { label: "1 week", value: 168 },
];

function ExpirationSetting({
  value,
  onChange,
}: ExpirationSettingProps): React.ReactElement {
  return (
    <div style={styles.settingItem}>
      <div style={styles.settingInfo}>
        <div style={styles.settingLabel}>
          <Clock
            size={12}
            strokeWidth={2}
            style={{ display: "inline", marginRight: 5 }}
          />
          Session expiry
        </div>
        <div style={styles.settingDescription}>
          How long to keep recovery data
        </div>
      </div>
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={styles.select}
      >
        {EXPIRATION_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// ─── Toggle Setting ───────────────────────────────────────────────────────────

interface ToggleSettingProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  disabledReason?: string;
  accentColor?: string;
}

function ToggleSetting({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  disabledReason,
  accentColor = "var(--brand-500)",
}: ToggleSettingProps): React.ReactElement {
  return (
    <div
      style={{
        ...styles.settingItem,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <div style={styles.settingInfo}>
        <div style={styles.settingLabel}>{label}</div>
        <div style={styles.settingDescription}>
          {disabled && disabledReason ? (
            <span style={styles.disabledBadge}>{disabledReason}</span>
          ) : (
            description
          )}
        </div>
      </div>

      <Toggle
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        accentColor={accentColor}
      />
    </div>
  );
}

// ─── Toggle ──────────────────────────────────────────────────────────────────

interface ToggleProps {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  accentColor?: string;
}

function Toggle({
  checked,
  onChange,
  disabled = false,
  accentColor = "var(--brand-500)",
}: ToggleProps): React.ReactElement {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      style={{
        ...styles.toggle,
        backgroundColor: checked ? accentColor : "var(--neutral-200)",
        cursor: disabled ? "not-allowed" : "pointer",
      }}
    >
      <span
        style={{
          ...styles.toggleThumb,
          transform: checked ? "translateX(16px)" : "translateX(2px)",
        }}
      />
    </button>
  );
}

// ─── Settings Section ─────────────────────────────────────────────────────────

interface SettingsSectionProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

function SettingsSection({
  title,
  icon,
  children,
}: SettingsSectionProps): React.ReactElement {
  return (
    <div style={styles.section}>
      <div style={styles.sectionHeader}>
        <span style={styles.sectionIcon}>{icon}</span>
        <span style={styles.sectionTitle}>{title}</span>
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </div>
  );
}

// ─── Save Indicator ───────────────────────────────────────────────────────────

function SaveIndicator({
  status,
}: {
  status: "idle" | "saving" | "saved" | "error";
}): React.ReactElement {
  if (status === "idle") return <div style={{ width: 60 }} />;

  const config = {
    saving: { label: "Saving…", color: "var(--text-tertiary)" },
    saved: { label: "Saved", color: "var(--success-500)" },
    error: { label: "Error", color: "var(--error-500)" },
  }[status];

  return (
    <div
      style={{
        fontSize: 11,
        fontWeight: 500,
        color: config.color,
        minWidth: 60,
        textAlign: "right",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 4,
      }}
    >
      {status === "saved" && <CheckCircle2 size={11} strokeWidth={2.5} />}
      {status === "error" && <AlertCircle size={11} strokeWidth={2.5} />}
      {config.label}
    </div>
  );
}

// ─── Loading State ────────────────────────────────────────────────────────────

function LoadingState(): React.ReactElement {
  return (
    <div style={styles.loadingState}>
      {[1, 2, 3, 4].map((i) => (
        <div key={i} style={styles.loadingSkeleton} />
      ))}
    </div>
  );
}

// ─── Error Banner ─────────────────────────────────────────────────────────────

function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}): React.ReactElement {
  return (
    <div style={styles.errorBanner}>
      <AlertCircle size={13} strokeWidth={2} />
      <span style={{ flex: 1 }}>{message}</span>
      <button onClick={onDismiss} style={styles.errorDismiss}>
        ✕
      </button>
    </div>
  );
}

// ─── Sync Section (Stage 27) ────────────────────────────────────────────────

function SyncSection(): React.ReactElement {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(false);
  const [status, setStatus] = useState<{
    isRunning: boolean;
    lastSyncedAt: number | null;
    pendingCount: number;
  } | null>(null);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(refresh, 3000);
    return () => window.clearInterval(interval);
  }, []);

  async function refresh(): Promise<void> {
    try {
      const authResponse = await chrome.runtime.sendMessage({
        type: "AUTH_STATUS_REQUEST",
      });
      const authTyped = authResponse as {
        success: boolean;
        data?: { status: string };
      };
      const signedIn =
        authTyped.success && authTyped.data?.status === "signed_in";
      setIsAuthenticated(signedIn);

      if (signedIn) {
        const statusResponse = await chrome.runtime.sendMessage({
          type: "SYNC_STATUS",
        });
        const statusTyped = statusResponse as {
          success: boolean;
          data?: {
            isEnabled: boolean;
            isRunning: boolean;
            lastSyncedAt: number | null;
            pendingCount: number;
          };
        };
        if (statusTyped.success && statusTyped.data) {
          setSyncEnabled(statusTyped.data.isEnabled);
          setStatus({
            isRunning: statusTyped.data.isRunning,
            lastSyncedAt: statusTyped.data.lastSyncedAt,
            pendingCount: statusTyped.data.pendingCount,
          });
        }
      }
    } catch {
      // ignore
    }
  }

  async function handleToggle(value: boolean): Promise<void> {
    setSyncEnabled(value);
    try {
      await chrome.runtime.sendMessage({
        type: "SYNC_SET_ENABLED",
        payload: { enabled: value },
      });
      void refresh();
    } catch {
      setSyncEnabled(!value); // revert
    }
  }

  async function handleSyncNow(): Promise<void> {
    try {
      await chrome.runtime.sendMessage({ type: "SYNC_TRIGGER" });
      void refresh();
    } catch {
      // ignore
    }
  }

  if (!isAuthenticated) {
    return (
      <ToggleSetting
        label="Cloud sync"
        description="Sign in to sync across devices"
        checked={false}
        onChange={() => {
          /* disabled */
        }}
        disabled
        disabledReason="Sign in required"
      />
    );
  }

  return (
    <>
      <ToggleSetting
        label="Cloud sync"
        description="Sync your data across devices with encryption"
        checked={syncEnabled}
        onChange={(v) => void handleToggle(v)}
      />

      {syncEnabled && status && (
        <div style={styles.settingItem}>
          <div style={styles.settingInfo}>
            <div
              style={{
                fontSize: 11,
                color: "var(--text-tertiary)",
                lineHeight: 1.4,
              }}
            >
              {status.isRunning
                ? "Syncing…"
                : status.lastSyncedAt
                  ? `Last synced ${formatRelative(status.lastSyncedAt)}`
                  : "Never synced"}
              {status.pendingCount > 0 && ` · ${status.pendingCount} pending`}
            </div>
          </div>
          <button
            onClick={() => void handleSyncNow()}
            disabled={status.isRunning}
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "var(--brand-700)",
              backgroundColor: "var(--brand-50)",
              border: "1px solid var(--brand-100)",
              borderRadius: "var(--radius-sm)",
              padding: "4px 10px",
              cursor: status.isRunning ? "not-allowed" : "pointer",
              opacity: status.isRunning ? 0.5 : 1,
            }}
          >
            Sync now
          </button>
        </div>
      )}

      {syncEnabled && (
        <div
          style={{
            padding: "10px 14px",
            fontSize: 11,
            color: "var(--brand-700)",
            backgroundColor: "var(--brand-50)",
            borderTop: "1px solid var(--brand-100)",
            lineHeight: 1.5,
          }}
        >
          <strong>MVP encryption:</strong> Each device uses a unique encryption
          key. Data uploaded from here can only be decrypted on this device.
          Multi-device support coming soon.
        </div>
      )}
    </>
  );
}

function formatRelative(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  container: {
    width: "100%",
    minHeight: 520,
    display: "flex",
    flexDirection: "column" as const,
    backgroundColor: "var(--bg-app)",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 16px 13px",
    backgroundColor: "var(--bg-surface)",
    borderBottom: "1px solid var(--border-subtle)",
    gap: 8,
  },

  backButton: {
    width: 32,
    height: 32,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "var(--radius-md)",
    border: "1px solid var(--border-default)",
    backgroundColor: "var(--bg-surface)",
    color: "var(--text-secondary)",
    cursor: "pointer",
    flexShrink: 0,
    transition: "background-color var(--duration-fast) var(--ease-out)",
  },

  headerCenter: {
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
  },

  headerTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: "var(--text-primary)",
    letterSpacing: "-0.02em",
    lineHeight: 1.2,
  },

  headerSubtitle: {
    fontSize: 11,
    color: "var(--text-tertiary)",
    fontWeight: 400,
    lineHeight: 1.3,
    marginTop: 2,
  },

  content: {
    flex: 1,
    overflowY: "auto" as const,
    padding: "12px 12px 20px",
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
  },

  section: {
    backgroundColor: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "var(--radius-lg)",
    overflow: "hidden" as const,
    boxShadow: "var(--shadow-xs)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "10px 14px 9px",
    borderBottom: "1px solid var(--border-subtle)",
    backgroundColor: "var(--neutral-50)",
  },

  sectionIcon: {
    display: "flex",
    alignItems: "center",
    color: "var(--brand-600)",
  },

  sectionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-secondary)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.07em",
  },

  sectionBody: {
    display: "flex",
    flexDirection: "column" as const,
    padding: "0 0 2px",
  },

  settingItem: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "11px 14px",
    borderBottom: "1px solid var(--border-subtle)",
  },

  settingInfo: {
    flex: 1,
    minWidth: 0,
  },

  settingLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text-primary)",
    letterSpacing: "-0.005em",
    lineHeight: 1.3,
    display: "flex",
    alignItems: "center",
  },

  settingDescription: {
    fontSize: 11,
    color: "var(--text-tertiary)",
    marginTop: 2,
    lineHeight: 1.4,
    fontWeight: 400,
  },

  disabledBadge: {
    display: "inline-block",
    fontSize: 10,
    fontWeight: 600,
    color: "var(--brand-700)",
    backgroundColor: "var(--brand-50)",
    border: "1px solid var(--brand-100)",
    borderRadius: "var(--radius-full)",
    padding: "1px 7px",
    letterSpacing: "0.02em",
  },

  modeSelector: {
    display: "flex",
    margin: "0 14px 2px",
    backgroundColor: "var(--neutral-100)",
    borderRadius: "var(--radius-md)",
    padding: 3,
    gap: 2,
  },

  modeButton: {
    flex: 1,
    padding: "7px 6px",
    fontSize: 12,
    fontWeight: 500,
    borderRadius: "var(--radius-sm)",
    border: "none",
    cursor: "pointer",
    transition: "all var(--duration-fast) var(--ease-out)",
    letterSpacing: "-0.005em",
  },

  modeButtonActive: {
    backgroundColor: "var(--bg-surface)",
    color: "var(--brand-700)",
    fontWeight: 600,
    boxShadow: "var(--shadow-xs)",
  },

  modeButtonInactive: {
    backgroundColor: "transparent",
    color: "var(--text-tertiary)",
  },

  modeDescription: {
    fontSize: 11,
    color: "var(--text-tertiary)",
    lineHeight: 1.5,
    padding: "6px 14px 12px",
    fontWeight: 400,
  },

  select: {
    fontSize: 12,
    fontWeight: 500,
    color: "var(--text-primary)",
    backgroundColor: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "var(--radius-sm)",
    padding: "5px 8px",
    cursor: "pointer",
    outline: "none",
    flexShrink: 0,
    appearance: "auto" as const,
  },

  toggle: {
    position: "relative" as const,
    width: 36,
    height: 20,
    borderRadius: "var(--radius-full)",
    border: "none",
    transition: "background-color var(--duration-fast) var(--ease-out)",
    flexShrink: 0,
    padding: 0,
  },

  toggleThumb: {
    position: "absolute" as const,
    top: 2,
    width: 16,
    height: 16,
    borderRadius: "50%",
    backgroundColor: "#ffffff",
    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
    transition: "transform var(--duration-fast) var(--ease-out)",
    display: "block",
  },

  privacyFooter: {
    display: "flex",
    alignItems: "flex-start",
    gap: 7,
    padding: "10px 12px",
    backgroundColor: "var(--brand-50)",
    border: "1px solid var(--brand-100)",
    borderRadius: "var(--radius-md)",
    fontSize: 11,
    color: "var(--brand-700)",
    fontWeight: 500,
    letterSpacing: "-0.005em",
    lineHeight: 1.5,
    marginTop: 4,
  },

  loadingState: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
    padding: "4px 0",
  },

  loadingSkeleton: {
    height: 72,
    backgroundColor: "var(--neutral-100)",
    borderRadius: "var(--radius-lg)",
    border: "1px solid var(--border-subtle)",
  },

  errorBanner: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "10px 12px",
    backgroundColor: "#FEF3F2",
    border: "1px solid #FECDCA",
    borderRadius: "var(--radius-md)",
    fontSize: 12,
    color: "#B42318",
    fontWeight: 500,
  },

  errorDismiss: {
    background: "none",
    border: "none",
    color: "#B42318",
    cursor: "pointer",
    fontSize: 12,
    padding: "0 2px",
    flexShrink: 0,
  },
} as const;

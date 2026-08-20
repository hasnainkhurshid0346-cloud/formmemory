/**
 * FormMemory Background Service Worker
 *
 * Coordinates messages between content scripts and popups.
 * Manages per-tab field cache, profile storage, learned aliases,
 * corrections, form recovery sessions, user settings, and sync (Stage 27).
 */

import type {
  AutofillDecision,
  FieldClassification,
  FieldDescriptor,
  UserPreferences,
  UUID,
} from "@formmemory/types";
import { createLogger } from "../shared/logger";
import type {
  CreateProfileFieldPayload,
  DeleteProfileFieldPayload,
  ExtensionMessage,
  FieldsDetectedPayload,
  ProfileUpdatedPayload,
  RecoveryGetSessionPayload,
  RecoveryMarkPayload,
  RecoverySaveSnapshotPayload,
  SetActiveProfilePayload,
  UpdateProfileFieldPayload,
  UpdateSettingsPayload,
} from "../shared/messages";
import { fieldAliasRepository } from "../storage/FieldAliasRepository";
import { fieldCorrectionRepository } from "../storage/FieldCorrectionRepository";
import { profileFieldRepository } from "../storage/ProfileFieldRepository";
import { profileRepository } from "../storage/ProfileRepository";
import { storageManager } from "../storage/StorageManager";
import { formSessionRepository } from "../recovery/FormSessionRepository";
import { checkSupabaseConnectivity } from "../shared/supabaseClient";
import { authManager } from "./AuthManager";
import { syncManager } from "../sync/SyncManager";
import { supabase } from "../shared/supabaseClient";
const log = createLogger("Background");

const DEFAULT_RECOVERY_TTL_MS = 24 * 60 * 60 * 1000;

// ─── Per-Tab Field Cache ─────────────────────────────────────────────────────

interface TabFieldState {
  fields: FieldDescriptor[];
  classifications: FieldClassification[];
  decisions: AutofillDecision[];
  domain: string;
  detectedAt: number;
}

const tabFields = new Map<number, TabFieldState>();

// ─── Extension Lifecycle ─────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    log.info("Extension installed. Setting up initial state.");
    void initializeExtension();
  }

  if (details.reason === "update") {
    log.info(
      `Extension updated to version ${chrome.runtime.getManifest().version}`,
    );
    void initializeExtension();
  }
});

chrome.runtime.onStartup.addListener(() => {
  log.info("Browser started. Extension active.");
  void initializeExtension();
});

async function initializeExtension(): Promise<void> {
  try {
    await initializeDefaultSettings();

    try {
      const purged = await profileFieldRepository.purgeSoftDeletedFields();
      if (purged > 0) {
        log.info(`Purged ${purged} orphaned soft-deleted profile fields`);
      }
    } catch (error) {
      log.warn("Failed to purge soft-deleted fields:", error);
    }

    try {
      const purgedSessions = await formSessionRepository.purgeExpired();
      if (purgedSessions > 0) {
        log.info(`Purged ${purgedSessions} expired form sessions`);
      }
    } catch (error) {
      log.warn("Failed to purge expired sessions:", error);
    }

    const defaultProfile = await storageManager.ensureDefaultProfile();

    const existing = await chrome.storage.local.get("activeProfileId");
    if (!existing["activeProfileId"]) {
      await chrome.storage.local.set({ activeProfileId: defaultProfile.id });
      log.info(`Set active profile to ${defaultProfile.id}`);
    }
  } catch (error) {
    log.error("Failed to initialize extension state:", error);
  }
}

// ─── Stage 27: Periodic Sync Alarm ───────────────────────────────────────────

chrome.alarms.create("sync_tick", { periodInMinutes: 0.5 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "sync_tick") {
    void syncManager.runSync().catch((err) => {
      log.warn("Scheduled sync failed:", err);
    });
  }
});

// ─── Tab Cleanup ─────────────────────────────────────────────────────────────

chrome.tabs.onRemoved.addListener((tabId) => {
  tabFields.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    tabFields.delete(tabId);
    void updateBadgeForTab(tabId);
  }
});

// ─── Broadcasts ──────────────────────────────────────────────────────────────

async function broadcastToAllTabs(message: ExtensionMessage): Promise<void> {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id === undefined) continue;
      if (tab.url && /^(chrome|about|chrome-extension|edge):/.test(tab.url))
        continue;

      chrome.tabs.sendMessage(tab.id, message).catch(() => {
        // Silently ignore
      });
    }
  } catch (error) {
    log.warn("Failed to broadcast message:", error);
  }
}

async function broadcastProfileUpdated(
  payload: ProfileUpdatedPayload,
): Promise<void> {
  await broadcastToAllTabs({ type: "PROFILE_UPDATED", payload });
}

async function broadcastLearnedDataUpdated(): Promise<void> {
  await broadcastToAllTabs({
    type: "LEARNED_DATA_UPDATED",
    payload: { timestamp: Date.now() },
  });
}

async function broadcastSettingsUpdated(
  settings: UserPreferences,
): Promise<void> {
  await broadcastToAllTabs({
    type: "SETTINGS_UPDATED",
    payload: { settings, timestamp: Date.now() },
  });
}

// ─── Message Routing ─────────────────────────────────────────────────────────

function isExtensionMessage(message: unknown): message is ExtensionMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    typeof (message as Record<string, unknown>)["type"] === "string"
  );
}

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: unknown) => void,
  ) => {
    if (!isExtensionMessage(message)) {
      sendResponse({ success: false, error: "Malformed message" });
      return false;
    }

    void handleMessage(message, sender, sendResponse);
    return true;
  },
);

async function handleMessage(
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
  sendResponse: (response: unknown) => void,
): Promise<void> {
  try {
    switch (message.type) {
      case "PING": {
        const supabaseStatus = await checkSupabaseConnectivity();
        sendResponse({
          success: true,
          data: {
            alive: true,
            version: chrome.runtime.getManifest().version,
            timestamp: Date.now(),
            supabase: {
              reachable: supabaseStatus.reachable,
              latencyMs: supabaseStatus.latencyMs ?? null,
              error: supabaseStatus.error ?? null,
            },
          },
        });
        break;
      }

      case "AUTH_VERIFY_OTP": {
        const payload = message.payload as
          { email: string; token: string } | undefined;
        if (!payload?.email || !payload?.token) {
          sendResponse({
            success: false,
            error: "Email and code are required",
          });
          break;
        }

        try {
          const result = await authManager.verifyOtp(
            payload.email,
            payload.token,
          );
          sendResponse({ success: true, data: result });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error ? error.message : "Verification failed",
          });
        }
        break;
      }

      case "AI_CLASSIFY_FIELDS": {
        const payload = message.payload as
          | {
              fields: Array<{
                fieldId: string;
                label: string | null;
                name: string | null;
                placeholder: string | null;
                context: string | null;
                fingerprint: string;
              }>;
            }
          | undefined;

        if (!payload || !payload.fields || payload.fields.length === 0) {
          sendResponse({ success: true, data: { results: [] } });
          break;
        }

        try {
          // Run ALL classifications in PARALLEL
          const promises = payload.fields.map(async (field) => {
            try {
              const { data, error } = await supabase.functions.invoke(
                "classify-field",
                {
                  body: {
                    mode: "classify",
                    fingerprint: field.fingerprint,
                    label: field.label,
                    name: field.name,
                    placeholder: field.placeholder,
                    context: field.context,
                  },
                },
              );

              return {
                fieldId: field.fieldId,
                canonicalField:
                  !error && data
                    ? (data.canonicalField ?? "UNKNOWN")
                    : "UNKNOWN",
                confidence: !error && data ? (data.confidence ?? 0) : 0,
                reasoning:
                  !error && data
                    ? (data.reasoning ?? "")
                    : (error?.message ?? "Failed"),
              };
            } catch (err) {
              return {
                fieldId: field.fieldId,
                canonicalField: "UNKNOWN",
                confidence: 0,
                reasoning: err instanceof Error ? err.message : "Failed",
              };
            }
          });

          const results = await Promise.all(promises);
          sendResponse({ success: true, data: { results } });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "AI classification failed",
          });
        }
        break;
      }

      case 'AI_MATCH_OPTIONS': {
  const payload = message.payload as {
    requests: Array<{
      fieldLabel: string;
      userValue: string;
      options: string[];
      fingerprint: string;
    }>;
  } | undefined;

  if (!payload || !payload.requests || payload.requests.length === 0) {
    sendResponse({ success: true, data: { results: [] } });
    break;
  }

  try {
    // Run ALL option matches in PARALLEL
    const promises = payload.requests.map(async (req) => {
      try {
        const { data, error } = await supabase.functions.invoke('classify-field', {
          body: {
            mode: 'match_option',
            fingerprint: req.fingerprint,
            fieldLabel: req.fieldLabel,
            userValue: req.userValue,
            options: req.options,
          },
        });

        return {
          fingerprint: req.fingerprint,
          matchedOption: (!error && data) ? (data.matchedOption ?? null) : null,
          confidence: (!error && data) ? (data.confidence ?? 0) : 0,
          reasoning: (!error && data) ? (data.reasoning ?? '') : (error?.message ?? 'Failed'),
        };
      } catch (err) {
        return {
          fingerprint: req.fingerprint,
          matchedOption: null,
          confidence: 0,
          reasoning: err instanceof Error ? err.message : 'Failed',
        };
      }
    });

    const results = await Promise.all(promises);
    sendResponse({ success: true, data: { results } });
  } catch (error) {
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'AI matching failed',
    });
  }
  break;
}
      case "AUTH_RESEND_OTP": {
        const payload = message.payload as { email: string } | undefined;
        if (!payload?.email) {
          sendResponse({ success: false, error: "Email is required" });
          break;
        }

        try {
          await authManager.resendOtp(payload.email);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Failed to resend",
          });
        }
        break;
      }

      case "AUTH_STATUS_REQUEST": {
        sendResponse({ success: true, data: authManager.getStatus() });
        break;
      }

      case "AUTH_SIGN_UP": {
        const payload = message.payload as
          { email: string; password: string } | undefined;
        if (!payload?.email || !payload?.password) {
          sendResponse({
            success: false,
            error: "Email and password are required",
          });
          break;
        }

        try {
          const result = await authManager.signUp(
            payload.email,
            payload.password,
          );
          sendResponse({ success: true, data: result });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Sign up failed",
          });
        }
        break;
      }

      case "AUTH_SIGN_IN": {
        const payload = message.payload as
          { email: string; password: string } | undefined;
        if (!payload?.email || !payload?.password) {
          sendResponse({
            success: false,
            error: "Email and password are required",
          });
          break;
        }

        try {
          const result = await authManager.signIn(
            payload.email,
            payload.password,
          );
          sendResponse({ success: true, data: result });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Sign in failed",
          });
        }
        break;
      }

      case "AUTH_SIGN_OUT": {
        try {
          await authManager.signOut();
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Sign out failed",
          });
        }
        break;
      }

      case "AUTH_RESET_PASSWORD": {
        const payload = message.payload as { email: string } | undefined;
        if (!payload?.email) {
          sendResponse({ success: false, error: "Email is required" });
          break;
        }

        try {
          await authManager.resetPassword(payload.email);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Reset failed",
          });
        }
        break;
      }

      case "AUTH_RESEND_VERIFICATION": {
        const payload = message.payload as { email: string } | undefined;
        if (!payload?.email) {
          sendResponse({ success: false, error: "Email is required" });
          break;
        }

        try {
          await authManager.resendVerification(payload.email);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Resend failed",
          });
        }
        break;
      }

      // ─── Stage 27: Sync ────────────────────────────────────────────────

      case "SYNC_TRIGGER": {
        try {
          const result = await syncManager.runSync();
          sendResponse({ success: true, data: result });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Sync failed",
          });
        }
        break;
      }

      case "SYNC_STATUS": {
        const status = await syncManager.getStatus();
        sendResponse({ success: true, data: status });
        break;
      }

      case "SYNC_SET_ENABLED": {
        const payload = message.payload as { enabled: boolean } | undefined;
        if (typeof payload?.enabled !== "boolean") {
          sendResponse({ success: false, error: "Missing enabled flag" });
          break;
        }
        try {
          await syncManager.setEnabled(payload.enabled);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error ? error.message : "Failed to toggle sync",
          });
        }
        break;
      }

      // ─── Settings ──────────────────────────────────────────────────────

      case "GET_SETTINGS": {
        const stored = await chrome.storage.local.get("settings");
        sendResponse({
          success: true,
          data:
            (stored["settings"] as UserPreferences | undefined) ??
            getDefaultSettings(),
        });
        break;
      }

      case "UPDATE_SETTINGS": {
        const payload = message.payload as UpdateSettingsPayload | undefined;
        if (!payload || typeof payload !== "object") {
          sendResponse({ success: false, error: "Missing payload" });
          break;
        }

        try {
          const stored = await chrome.storage.local.get("settings");
          const current: UserPreferences =
            (stored["settings"] as UserPreferences | undefined) ??
            getDefaultSettings();

          const merged = mergeAndValidateSettings(current, payload);

          await chrome.storage.local.set({ settings: merged });
          void broadcastSettingsUpdated(merged);

          log.info(`Settings updated: ${Object.keys(payload).join(", ")}`);
          sendResponse({ success: true, data: merged });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to update settings",
          });
        }
        break;
      }

      // ─── Content-script coordination ───────────────────────────────────

      case "CONTENT_SCRIPT_READY": {
        const tabId = sender.tab?.id;
        log.info(`Content script ready on tab ${tabId}`);
        if (tabId !== undefined) {
          tabFields.delete(tabId);
          void updateBadgeForTab(tabId);
        }
        sendResponse({ success: true });
        break;
      }

      case "FIELDS_DETECTED": {
        const payload = message.payload as FieldsDetectedPayload | undefined;
        const tabId = sender.tab?.id;

        if (payload && tabId !== undefined) {
          tabFields.set(tabId, {
            fields: payload.fields,
            classifications: payload.classifications,
            decisions: payload.decisions,
            domain: payload.domain,
            detectedAt: payload.detectedAt,
          });

          const actionable = payload.decisions.filter(
            (d) =>
              d.action === "autofill" ||
              d.action === "suggest" ||
              d.action === "ask",
          ).length;

          log.info(
            `Cached ${payload.fields.length} fields for tab ${tabId} ` +
              `(${payload.domain}) — ${actionable} actionable`,
          );

          void updateBadgeForTab(tabId);
        }

        sendResponse({ success: true });
        break;
      }

      case "GET_DETECTED_FIELDS": {
        const payload = message.payload as { tabId?: number } | undefined;
        const requestedTabId = payload?.tabId;

        if (typeof requestedTabId !== "number") {
          sendResponse({
            success: false,
            error: "GET_DETECTED_FIELDS requires a tabId in payload",
          });
          break;
        }

        const cached = tabFields.get(requestedTabId);

        if (cached) {
          sendResponse({
            success: true,
            data: {
              fields: cached.fields,
              classifications: cached.classifications,
              decisions: cached.decisions,
              domain: cached.domain,
              detectedAt: cached.detectedAt,
            },
          });
        } else {
          try {
            const response = await chrome.tabs.sendMessage(requestedTabId, {
              type: "GET_DETECTED_FIELDS",
            });
            sendResponse(response);
          } catch {
            sendResponse({
              success: true,
              data: {
                fields: [],
                classifications: [],
                decisions: [],
                domain: "",
                detectedAt: null,
              },
            });
          }
        }
        break;
      }

      // ─── Profiles ──────────────────────────────────────────────────────

      case "GET_PROFILES": {
        const profiles = await storageManager.loadAllProfiles();
        const stored = await chrome.storage.local.get("activeProfileId");
        sendResponse({
          success: true,
          data: {
            profiles,
            activeProfileId: (stored["activeProfileId"] as UUID | null) ?? null,
          },
        });
        break;
      }

      case "GET_ACTIVE_PROFILE": {
        const stored = await chrome.storage.local.get("activeProfileId");
        const activeId = stored["activeProfileId"] as UUID | null | undefined;

        if (!activeId) {
          sendResponse({ success: true, data: { profile: null } });
          break;
        }

        const profile = await storageManager.loadFullProfile(activeId);
        sendResponse({ success: true, data: { profile } });
        break;
      }

      case "SET_ACTIVE_PROFILE": {
        const payload = message.payload as SetActiveProfilePayload | undefined;
        if (!payload?.profileId) {
          sendResponse({ success: false, error: "Missing profileId" });
          break;
        }

        const profile = await profileRepository.findById(payload.profileId);
        if (!profile) {
          sendResponse({ success: false, error: "Profile not found" });
          break;
        }

        await chrome.storage.local.set({ activeProfileId: payload.profileId });
        void broadcastProfileUpdated({
          profileId: payload.profileId,
          changeType: "activate",
          timestamp: Date.now(),
        });
        sendResponse({ success: true });
        break;
      }

      case "CREATE_PROFILE_FIELD": {
        const payload = message.payload as
          CreateProfileFieldPayload | undefined;
        if (!payload) {
          sendResponse({ success: false, error: "Missing payload" });
          break;
        }

        try {
          const stored = await profileFieldRepository.create({
            profileId: payload.profileId,
            canonicalField: payload.canonicalField,
            value: payload.value,
            label: payload.label ?? null,
            isPreferred: payload.isPreferred ?? false,
          });

          void broadcastProfileUpdated({
            profileId: payload.profileId,
            changeType: "create",
            timestamp: Date.now(),
          });

          sendResponse({
            success: true,
            data: { field: profileFieldRepository.toProfileField(stored) },
          });
        } catch (error) {
          const isConstraint =
            error instanceof DOMException && error.name === "ConstraintError";

          if (isConstraint) {
            sendResponse({
              success: false,
              error: "This exact value is already saved for this field type.",
            });
          } else {
            const errMsg =
              error instanceof Error ? error.message : "Failed to create field";
            log.warn("CREATE_PROFILE_FIELD failed:", error);
            sendResponse({ success: false, error: errMsg });
          }
        }
        break;
      }

      case "UPDATE_PROFILE_FIELD": {
        const payload = message.payload as
          UpdateProfileFieldPayload | undefined;
        if (!payload?.fieldId) {
          sendResponse({ success: false, error: "Missing fieldId" });
          break;
        }

        try {
          const updateInput: {
            value?: string;
            label?: string | null;
            isPreferred?: boolean;
          } = {};

          if (payload.value !== undefined) updateInput.value = payload.value;
          if (payload.label !== undefined) updateInput.label = payload.label;
          if (payload.isPreferred !== undefined)
            updateInput.isPreferred = payload.isPreferred;

          const updated = await profileFieldRepository.update(
            payload.fieldId,
            updateInput,
          );

          void broadcastProfileUpdated({
            profileId: updated.profileId,
            changeType: "update",
            timestamp: Date.now(),
          });

          sendResponse({
            success: true,
            data: { field: profileFieldRepository.toProfileField(updated) },
          });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Update failed",
          });
        }
        break;
      }

      case "DELETE_PROFILE_FIELD": {
        const payload = message.payload as
          DeleteProfileFieldPayload | undefined;
        if (!payload?.fieldId) {
          sendResponse({ success: false, error: "Missing fieldId" });
          break;
        }

        try {
          const existing = await profileFieldRepository.findById(
            payload.fieldId,
          );
          await profileFieldRepository.delete(payload.fieldId);

          if (existing) {
            void broadcastProfileUpdated({
              profileId: existing.profileId,
              changeType: "delete",
              timestamp: Date.now(),
            });
          }

          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Delete failed",
          });
        }
        break;
      }

      // ─── Learning ──────────────────────────────────────────────────────

      case "SAVE_LEARNED_VALUE": {
        const payload = message.payload as
          | {
              canonicalField: string;
              value: string;
              label: string | null;
            }
          | undefined;

        if (!payload) {
          sendResponse({ success: false, error: "Missing payload" });
          break;
        }

        try {
          const stored = await chrome.storage.local.get("activeProfileId");
          const activeId = stored["activeProfileId"] as UUID | null | undefined;
          if (!activeId) {
            sendResponse({ success: false, error: "No active profile" });
            break;
          }

          const field = await profileFieldRepository.create({
            profileId: activeId,
            canonicalField: payload.canonicalField as never,
            value: payload.value,
            label: payload.label,
          });

          void broadcastProfileUpdated({
            profileId: activeId,
            changeType: "create",
            timestamp: Date.now(),
          });

          log.info(`Learned new value for ${payload.canonicalField}`);

          sendResponse({
            success: true,
            data: { field: profileFieldRepository.toProfileField(field) },
          });
        } catch (error) {
          const isConstraint =
            error instanceof DOMException && error.name === "ConstraintError";
          if (isConstraint) {
            sendResponse({ success: false, error: "Value already exists" });
          } else {
            sendResponse({
              success: false,
              error: error instanceof Error ? error.message : "Failed to save",
            });
          }
        }
        break;
      }

      case "RECORD_LEARNED_ALIAS": {
        const payload = message.payload as
          | {
              label: string;
              canonicalField: string;
            }
          | undefined;

        if (!payload) {
          sendResponse({ success: false, error: "Missing payload" });
          break;
        }

        try {
          await fieldAliasRepository.createIfNew({
            aliasText: payload.label,
            canonicalField: payload.canonicalField as never,
            confidence: 0.85,
            source: "learned",
            domain: null,
          });
          void broadcastLearnedDataUpdated();
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error ? error.message : "Failed to save alias",
          });
        }
        break;
      }

      case "GET_LEARNED_DATA": {
        const [corrections, aliases] = await Promise.all([
          fieldCorrectionRepository.findAll(),
          fieldAliasRepository.findAll(),
        ]);

        sendResponse({
          success: true,
          data: {
            corrections: corrections.map((c) =>
              fieldCorrectionRepository.toFieldCorrection(c),
            ),
            aliases: aliases.map((a) => fieldAliasRepository.toFieldAlias(a)),
          },
        });
        break;
      }

      case "CORRECT_FIELD_CLASSIFICATION": {
        const payload = message.payload as
          | {
              domain: string;
              label: string;
              originalClassification: string;
              correctedField: string;
            }
          | undefined;

        if (!payload || !payload.domain || !payload.label) {
          sendResponse({ success: false, error: "Missing required fields" });
          break;
        }

        try {
          await fieldCorrectionRepository.upsert({
            domain: payload.domain,
            originalAlias: payload.label,
            originalClassification: payload.originalClassification as never,
            correctedField: payload.correctedField as never,
          });

          void broadcastLearnedDataUpdated();
          log.info(
            `Recorded correction: "${payload.label}" → ${payload.correctedField}`,
          );
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to save correction",
          });
        }
        break;
      }

      // ─── Recovery ──────────────────────────────────────────────────────

      case "RECOVERY_SAVE_SNAPSHOT": {
        const payload = message.payload as
          RecoverySaveSnapshotPayload | undefined;
        if (!payload || !payload.formIdentifier) {
          sendResponse({ success: false, error: "Missing recovery payload" });
          break;
        }

        try {
          const settings = await chrome.storage.local.get("settings");
          const stored = settings["settings"] as UserPreferences | undefined;
          if (stored && stored.formRecoveryEnabled === false) {
            sendResponse({ success: true, data: { skipped: true } });
            break;
          }

          const ttlHours = stored?.recoveryExpirationHours ?? 24;
          const ttlMs = ttlHours * 60 * 60 * 1000;

          await formSessionRepository.upsert({
            domain: payload.domain,
            url: payload.url,
            formIdentifier: payload.formIdentifier,
            fields: payload.fields,
            ttlMs: ttlMs > 0 ? ttlMs : DEFAULT_RECOVERY_TTL_MS,
          });

          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to save snapshot",
          });
        }
        break;
      }

      case "RECOVERY_GET_SESSION": {
        const payload = message.payload as
          RecoveryGetSessionPayload | undefined;
        if (!payload || !payload.formIdentifier) {
          sendResponse({ success: false, error: "Missing payload" });
          break;
        }

        try {
          const session = await formSessionRepository.findRecoverable(
            payload.domain,
            payload.formIdentifier,
          );

          if (!session) {
            sendResponse({ success: true, data: null });
            break;
          }

          sendResponse({
            success: true,
            data: {
              sessionId: session.id,
              fields: session.fields.map((f) => ({
                selector: f.selector,
                value: f.value,
              })),
              savedAt: session.updatedAt,
            },
          });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to fetch session",
          });
        }
        break;
      }

      case "RECOVERY_MARK_RESTORED": {
        const payload = message.payload as RecoveryMarkPayload | undefined;
        if (!payload?.sessionId) {
          sendResponse({ success: false, error: "Missing sessionId" });
          break;
        }

        try {
          await formSessionRepository.markRestored(payload.sessionId);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to mark restored",
          });
        }
        break;
      }

      case "RECOVERY_MARK_DISCARDED": {
        const payload = message.payload as RecoveryMarkPayload | undefined;
        if (!payload?.sessionId) {
          sendResponse({ success: false, error: "Missing sessionId" });
          break;
        }

        try {
          await formSessionRepository.markDiscarded(payload.sessionId);
          sendResponse({ success: true });
        } catch (error) {
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Failed to mark discarded",
          });
        }
        break;
      }

      default: {
        log.warn(`Unknown message type: ${message.type}`);
        sendResponse({
          success: false,
          error: `Unknown message type: ${message.type}`,
        });
      }
    }
  } catch (error) {
    log.error("Message handler threw:", error);
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : "Handler error",
    });
  }
}

// ─── Badge Management ────────────────────────────────────────────────────────

async function updateBadgeForTab(tabId: number): Promise<void> {
  const state = tabFields.get(tabId);

  try {
    if (!state || state.decisions.length === 0) {
      await chrome.action.setBadgeText({ tabId, text: "" });
      return;
    }

    const actionableCount = state.decisions.filter(
      (d) => d.action !== "skip",
    ).length;
    const text =
      actionableCount === 0
        ? ""
        : actionableCount > 99
          ? "99+"
          : String(actionableCount);

    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: "#6938EF" });
    await chrome.action.setBadgeTextColor({ tabId, color: "#FFFFFF" });
  } catch (error) {
    log.warn("Failed to update badge:", error);
  }
}

// ─── Settings ────────────────────────────────────────────────────────────────

function getDefaultSettings(): UserPreferences {
  return {
    autofillMode: "suggest",
    learningEnabled: true,
    formRecoveryEnabled: true,
    recoveryExpirationHours: 24,
    syncEnabled: false,
    safeMode: false,
    aiEnabled: false,
    debugMode: false,
  };
}

function mergeAndValidateSettings(
  current: UserPreferences,
  update: UpdateSettingsPayload,
): UserPreferences {
  const merged: UserPreferences = { ...current, ...update };

  if (
    merged.autofillMode !== "manual" &&
    merged.autofillMode !== "suggest" &&
    merged.autofillMode !== "smart"
  ) {
    merged.autofillMode = "suggest";
  }

  if (
    typeof merged.recoveryExpirationHours !== "number" ||
    !Number.isFinite(merged.recoveryExpirationHours) ||
    merged.recoveryExpirationHours < 1
  ) {
    merged.recoveryExpirationHours = 24;
  } else if (merged.recoveryExpirationHours > 168) {
    merged.recoveryExpirationHours = 168;
  }

  merged.learningEnabled = Boolean(merged.learningEnabled);
  merged.formRecoveryEnabled = Boolean(merged.formRecoveryEnabled);
  merged.syncEnabled = Boolean(merged.syncEnabled);
  merged.safeMode = Boolean(merged.safeMode);
  merged.aiEnabled = Boolean(merged.aiEnabled);
  merged.debugMode = Boolean(merged.debugMode);

  return merged;
}

async function initializeDefaultSettings(): Promise<void> {
  const existing = await chrome.storage.local.get("settings");

  if (!existing["settings"]) {
    await chrome.storage.local.set({
      settings: getDefaultSettings(),
      authState: null,
    });
    log.info("Default settings initialized.");
  }
}

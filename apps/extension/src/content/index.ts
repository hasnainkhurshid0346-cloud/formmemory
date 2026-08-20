/**
 * Fyllo Content Script
 * Runs inside every webpage the user visits. Responsibilities:
 *   - Detect form fields
 *   - Classify each field
 *   - Build a FormContext for safety decisions
 *   - Match classifications against the active user profile
 *   - Decide the action for each matched field
 *   - Report everything to the background worker
 *   - React to profile, learned-data, and settings changes
 *   - Fill the form when the user clicks Fill Form
 *   - Queue new values for the batch learning prompt
 *   - Offer to restore a previous session via FormRecoveryManager
 *   - Render debug overlays when debug mode is enabled
 */

import type {
  AutofillDecision,
  FieldAlias,
  FieldClassification,
  FieldCorrection,
  FieldDescriptor,
  UserPreferences,
  UserProfile,
  UUID,
} from "@formmemory/types";
import { highlightFilledElement } from "../autofill/FillHighlighter";

import { ConfidenceEngine } from "../confidence/ConfidenceEngine";
import { FormDetector } from "../detection/FormDetector";
import { debugOverlayManager } from "../debug/DebugOverlay";
import { FieldIntelligenceEngine } from "../intelligence/FieldIntelligenceEngine";
import { buildLearnedDataSnapshot } from "../intelligence/levels/Level7LearnedAliases";
import { LearningEngine } from "../learning/LearningEngine";
import { batchLearningQueue } from "../learning/BatchLearningQueue";
import { BatchTriggerDetector } from "../learning/BatchTriggerDetector";
import { BatchLearningPrompt } from "../learning/BatchLearningPrompt";
import { MatchingEngine } from "../matching/MatchingEngine";
import { FormRecoveryManager } from "../recovery/FormRecoveryManager";
import { buildFormContext, type FormContext } from "../safety/FormContext";
import { createLogger } from "../shared/logger";
import { fillElement } from "../autofill/DomFiller";
import { deepQuerySelectorAll } from "../detection/ShadowDomWalker";
import { extractFieldDescriptor } from "../detection/FieldExtractor";

import {
  AutofillEngine,
  type FillMode,
  type FillSummary,
} from "../autofill/AutofillEngine";
import type {
  ExtensionMessage,
  ExtensionResponse,
  FieldsDetectedPayload,
  FillFormRequestPayload,
  SettingsUpdatedPayload,
} from "../shared/messages";

const log = createLogger("Content");
const FIELD_SELECTOR = "input, select, textarea";

// ─── State ───────────────────────────────────────────────────────────────────

let detector: FormDetector | null = null;
const intelligence = new FieldIntelligenceEngine();
const matching = new MatchingEngine();
const confidenceEngine = new ConfidenceEngine();
const autofillEngine = new AutofillEngine();

let latestFields: FieldDescriptor[] = [];
let latestClassifications: FieldClassification[] = [];
let latestDecisions: AutofillDecision[] = [];
let latestContext: FormContext = {
  domain: "",
  fieldCount: 0,
  dangerZones: {
    hasPaymentContext: false,
    hasPasswordContext: false,
    hasIdentityDocumentContext: false,
  },
};

let userPreferences: Pick<
  UserPreferences,
  "autofillMode" | "safeMode" | "debugMode"
> = {
  autofillMode: "suggest",
  safeMode: false,
  debugMode: false,
};

let activeProfile: UserProfile | null = null;

// ─── Batch Learning Setup (Fyllo v2) ─────────────────────────────────────────

let batchTrigger: BatchTriggerDetector;

const batchPrompt = new BatchLearningPrompt({
  onSaveAll: async (entries) => {
    log.info(`Saving ${entries.length} entries from batch prompt`);
    for (const entry of entries) {
      try {
        await sendMessage({
          type: "SAVE_LEARNED_VALUE",
          payload: {
            canonicalField: entry.canonicalField,
            value: entry.value,
            label: entry.label,
          },
        });

        if (entry.descriptor.label) {
          await sendMessage({
            type: "RECORD_LEARNED_ALIAS",
            payload: {
              label: entry.descriptor.label,
              canonicalField: entry.canonicalField,
            },
          });
        }
      } catch (err) {
        log.warn(`Failed to save entry for ${entry.canonicalField}:`, err);
      }
    }
    log.info("Batch save complete");
  },
  onDismiss: () => {
    log.info("User dismissed batch prompt");
  },
  onSessionDismiss: () => {
    log.info("Muting batch trigger for the rest of this session");
    batchTrigger.markSessionDismissed();
  },
});

batchTrigger = new BatchTriggerDetector({
  onTrigger: (reason) => {
    if (batchLearningQueue.isEmpty()) return;
    log.info(`Batch prompt triggered by: ${reason}`);
    batchPrompt.show();
  },
  isQueueEmpty: () => batchLearningQueue.isEmpty(),
  onBeforeTrigger: () => {
    learningEngine.flushPendingDebounces();
  },
});
batchTrigger.start();

// ─── Learning Engine ─────────────────────────────────────────────────────────

const learningEngine = new LearningEngine({
  batchTrigger,
  onSaveApproved: async ({ canonicalField, value, label }) => {
    try {
      const response = await sendMessage({
        type: "SAVE_LEARNED_VALUE",
        payload: { canonicalField, value, label },
      });
      if (!response.success) {
        log.warn("Learning save failed:", response.error);
      }
    } catch (error) {
      log.warn("Learning save error:", error);
    }
  },
});

// ─── Recovery Manager ────────────────────────────────────────────────────────

const recoveryManager = new FormRecoveryManager({
  fetchRecoverableSession: async ({ domain, formIdentifier }) => {
    try {
      const response = await sendMessage({
        type: "RECOVERY_GET_SESSION",
        payload: { domain, formIdentifier },
      });
      if (response.success && response.data) {
        return response.data as {
          sessionId: UUID;
          fields: Array<{ selector: string; value: string }>;
          savedAt: number;
        };
      }
      return null;
    } catch {
      return null;
    }
  },
  saveSnapshot: async (payload) => {
    try {
      await sendMessage({
        type: "RECOVERY_SAVE_SNAPSHOT",
        payload,
      });
    } catch (error) {
      log.warn("Snapshot save error:", error);
    }
  },
  markRestored: async (sessionId) => {
    try {
      await sendMessage({
        type: "RECOVERY_MARK_RESTORED",
        payload: { sessionId },
      });
    } catch {
      // ignore
    }
  },
  markDiscarded: async (sessionId) => {
    try {
      await sendMessage({
        type: "RECOVERY_MARK_DISCARDED",
        payload: { sessionId },
      });
    } catch {
      // ignore
    }
  },
});

// ─── Initialization ──────────────────────────────────────────────────────────

function initialize(): void {
  log.info(`Content script loaded on: ${window.location.hostname}`);

  void reportReady();
  void loadPreferences();
  void loadActiveProfile();
  void loadLearnedData();
  startFormDetection();
}

async function loadPreferences(): Promise<void> {
  try {
    const response = await sendMessage({ type: "GET_SETTINGS" });
    if (response.success && response.data) {
      applySettings(response.data as UserPreferences);
    }
  } catch {
    // fall back to defaults
  }
}

function applySettings(settings: UserPreferences): void {
  const wasDebugMode = userPreferences.debugMode;
  userPreferences = {
    autofillMode: settings.autofillMode,
    safeMode: settings.safeMode,
    debugMode: settings.debugMode,
  };

  learningEngine.setEnabled(settings.learningEnabled !== false);
  intelligence.setAiEnabled(settings.aiEnabled === true);

  if (wasDebugMode && !settings.debugMode) {
    debugOverlayManager.destroy();
    log.info("Debug mode disabled — overlays removed");
  }

  if (!wasDebugMode && settings.debugMode && latestFields.length > 0) {
    debugOverlayManager.render(
      latestFields,
      latestClassifications,
      latestDecisions,
    );
    log.info("Debug mode enabled — rendering overlays");
  }

  if (latestFields.length > 0) {
    reprocessLatestFields();
  }
}

async function loadActiveProfile(): Promise<void> {
  try {
    const response = await sendMessage({ type: "GET_ACTIVE_PROFILE" });
    if (response.success && response.data) {
      const data = response.data as { profile: UserProfile | null };
      activeProfile = data.profile;
      log.info(
        `Loaded active profile: ${activeProfile?.name ?? "none"} (${activeProfile?.fields.length ?? 0} fields)`,
      );

      learningEngine.updateProfile(activeProfile);

      if (latestFields.length > 0) {
        reprocessLatestFields();
      }
    }
  } catch (error) {
    log.warn("Failed to load active profile:", error);
  }
}

async function loadLearnedData(): Promise<void> {
  try {
    const response = await sendMessage({ type: "GET_LEARNED_DATA" });
    if (response.success && response.data) {
      const data = response.data as {
        corrections: FieldCorrection[];
        aliases: FieldAlias[];
      };
      const snapshot = buildLearnedDataSnapshot(data.corrections, data.aliases);
      intelligence.setLearnedData(snapshot);
      log.info(
        `Loaded learned data: ${data.corrections.length} corrections, ${data.aliases.length} aliases`,
      );

      if (latestFields.length > 0) {
        reprocessLatestFields();
      }
    }
  } catch (error) {
    log.warn("Failed to load learned data:", error);
  }
}

function startFormDetection(): void {
  detector = new FormDetector({
    onFieldsUpdated: (fields) => {
      processFields(fields);
    },
  });

  detector.start();
}

// ─── Processing Pipeline ─────────────────────────────────────────────────────

function processFields(fields: FieldDescriptor[]): void {
  const startTime = performance.now();

  const classifications = intelligence.classifyBatch(fields);
  const context = buildFormContext(classifications, window.location.hostname);
  const matches = matching.matchBatch(
    fields,
    classifications,
    activeProfile,
    context,
  );

  const decisions = fields.map((descriptor, i) => {
    const classification = classifications[i];
    const match = matches[i];

    if (!classification || !match) {
      throw new Error(
        `Missing classification/match for field ${descriptor.id}`,
      );
    }

    return confidenceEngine.decide({
      descriptor,
      classification,
      preferences: userPreferences,
      matchedValue: match.matchedValue,
      selectionReason: match.selectionReason,
    });
  });

  const duration = performance.now() - startTime;

  latestFields = fields;
  latestClassifications = classifications;
  latestDecisions = decisions;
  latestContext = context;

  const willFill = decisions.filter((d) => d.action === "autofill").length;
  const willSuggest = decisions.filter((d) => d.action === "suggest").length;
  const willAsk = decisions.filter((d) => d.action === "ask").length;
  const withValues = decisions.filter(
    (d) => d.fieldMatch.matchedValue !== null,
  ).length;

  log.info(
    `Processed ${fields.length} fields in ${duration.toFixed(1)}ms — ${withValues} have values · ${willFill} autofill · ${willSuggest} suggest · ${willAsk} ask · danger zones: ${JSON.stringify(context.dangerZones)}`,
  );

  learningEngine.updateFormState({
    descriptors: fields,
    classifications,
    context,
  });

  void recoveryManager.onFormStateChanged({
    descriptors: fields,
    classifications,
    context,
    currentValueForField: readValueFromDom,
  });

  void sendFieldsDetected(fields, classifications, decisions);

  if (userPreferences.debugMode) {
    debugOverlayManager.render(fields, classifications, decisions);
  } else {
    debugOverlayManager.destroy();
  }
}

function reprocessLatestFields(): void {
  if (latestFields.length === 0) return;
  log.info("Reprocessing fields after data change");
  processFields([...latestFields]);
}

/**
 * 🚨 CRITICAL DYNAMIC RESCAN HELPERS:
 * Direct, live synchronous extraction pass that bypasses `fieldsChanged` threshold logic,
 * guaranteeing correct visibility assessment (isVisible: true) upon SPA step navigation.
 */
function runLiveRescan(): void {
  const elements = deepQuerySelectorAll(document, FIELD_SELECTOR);
  const fields: FieldDescriptor[] = [];

  for (const element of elements) {
    if (!(element instanceof HTMLElement)) continue;

    const descriptor = extractFieldDescriptor(element);
    if (descriptor) {
      fields.push(descriptor);
    }
  }

  processFields(fields);
}

function readValueFromDom(descriptor: FieldDescriptor): string {
  let element: Element | null = null;
  try {
    element = document.querySelector(descriptor.selector);
  } catch {
    return "";
  }

  if (element instanceof HTMLInputElement) return element.value;
  if (element instanceof HTMLTextAreaElement) return element.value;
  if (element instanceof HTMLSelectElement) {
    const option = element.options[element.selectedIndex];
    return option?.text ?? element.value;
  }
  return "";
}

// ─── Autofill Execution ──────────────────────────────────────────────────────

function performFillSync(mode: FillMode): FillSummary {
  const pairs = buildFillPairs();
  const summary = autofillEngine.fill(pairs, latestContext, mode);
  log.info(
    `Sync fill complete — filled ${summary.filled}, skipped ${summary.skipped}, failed ${summary.failed}`,
  );

  void recoveryManager.onFormStateChanged({
    descriptors: latestFields,
    classifications: latestClassifications,
    context: latestContext,
    currentValueForField: readValueFromDom,
  });

  return summary;
}

async function runAiOptionFills(mode: FillMode): Promise<void> {
  const pairs = buildFillPairs();
  const aiRequests: Array<{
    index: number;
    element: Element;
    fieldLabel: string;
    userValue: string;
    options: string[];
    fingerprint: string;
  }> = [];

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i]!;
    const { decision, descriptor } = pair;
    const { fieldMatch, action } = decision;

    if (mode === "autofill_only" && action !== "autofill") continue;
    if (mode === "all" && action !== "autofill" && action !== "suggest")
      continue;
    if (!fieldMatch.matchedValue) continue;

    let element: Element | null = null;
    try {
      element = document.querySelector(descriptor.selector);
    } catch {
      continue;
    }
    if (!element) continue;

    if (element instanceof HTMLSelectElement) {
      if (element.selectedIndex > 0) continue;

      const optionLabels = Array.from(element.options)
        .map((o) => o.text.trim())
        .filter((t) => t.length > 0);

      if (optionLabels.length === 0) continue;

      const fieldLabel = descriptor.label ?? descriptor.htmlName ?? "";
      const fingerprint = [
        fieldLabel.toLowerCase().trim(),
        fieldMatch.matchedValue.toLowerCase().trim(),
        optionLabels.sort().join("||"),
      ].join("||");

      aiRequests.push({
        index: i,
        element,
        fieldLabel,
        userValue: fieldMatch.matchedValue,
        options: optionLabels,
        fingerprint,
      });
    }

    if (element instanceof HTMLInputElement && element.type === "radio") {
      if (element.checked) continue;

      const name = element.name;
      if (!name) continue;

      const radios = document.querySelectorAll<HTMLInputElement>(
        `input[type="radio"][name="${CSS.escape(name)}"]`,
      );
      const anyChecked = Array.from(radios).some((r) => r.checked);
      if (anyChecked) continue;

      const optionLabels: string[] = [];
      radios.forEach((r) => {
        const label = findRadioLabel(r);
        if (label) optionLabels.push(label);
      });

      if (optionLabels.length === 0) continue;

      const fieldLabel = descriptor.label ?? descriptor.htmlName ?? "";
      const fingerprint = [
        fieldLabel.toLowerCase().trim(),
        fieldMatch.matchedValue.toLowerCase().trim(),
        optionLabels.sort().join("||"),
      ].join("||");

      aiRequests.push({
        index: i,
        element,
        fieldLabel,
        userValue: fieldMatch.matchedValue,
        options: optionLabels,
        fingerprint,
      });
    }
  }

  if (aiRequests.length === 0) return;

  log.info(`Sending ${aiRequests.length} option match requests to background`);

  try {
    const response = await sendMessage({
      type: "AI_MATCH_OPTIONS",
      payload: {
        requests: aiRequests.map((r) => ({
          fieldLabel: r.fieldLabel,
          userValue: r.userValue,
          options: r.options,
          fingerprint: r.fingerprint,
        })),
      },
    });

    const typed = response as {
      success: boolean;
      data?: {
        results: Array<{
          fingerprint: string;
          matchedOption: string | null;
          confidence: number;
          reasoning: string;
        }>;
      };
    };

    if (!typed.success || !typed.data) {
      log.warn("AI option matching failed:", typed);
      return;
    }

    let aiFilled = 0;
    for (const result of typed.data.results) {
      if (!result.matchedOption) continue;

      const req = aiRequests.find((r) => r.fingerprint === result.fingerprint);
      if (!req) continue;

      const filled = applyAiMatch(req.element, result.matchedOption);
      if (filled) {
        aiFilled++;
        log.info(
          `AI filled: "${req.fieldLabel}" → "${result.matchedOption}" (${Math.round(result.confidence * 100)}%)`,
        );
      }
    }

    if (aiFilled > 0) {
      log.info(`AI filled ${aiFilled} option fields`);
    }
  } catch (err) {
    log.warn("AI option matching error:", err);
  }
}

function applyAiMatch(element: Element, matchedOption: string): boolean {
  try {
    if (element instanceof HTMLSelectElement) {
      const options = Array.from(element.options);
      const match = options.find((o) => o.text.trim() === matchedOption);
      if (!match) return false;

      element.value = match.value;
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));

      try {
        highlightFilledElement(element);
      } catch {
        /* decorative */
      }
      return true;
    }

    if (element instanceof HTMLInputElement && element.type === "radio") {
      const name = element.name;
      if (!name) return false;

      const radios = document.querySelectorAll<HTMLInputElement>(
        `input[type="radio"][name="${CSS.escape(name)}"]`,
      );

      for (const radio of radios) {
        const label = findRadioLabel(radio);
        if (label === matchedOption) {
          radio.checked = true;
          radio.dispatchEvent(new Event("input", { bubbles: true }));
          radio.dispatchEvent(new Event("change", { bubbles: true }));
          radio.dispatchEvent(new Event("click", { bubbles: true }));

          try {
            highlightFilledElement(radio);
          } catch {
            /* decorative */
          }
          return true;
        }
      }
    }

    return false;
  } catch {
    return false;
  }
}

function findRadioLabel(radio: HTMLInputElement): string | null {
  const ariaLabel = radio.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel.trim();

  if (radio.id) {
    const label = document.querySelector(
      `label[for="${CSS.escape(radio.id)}"]`,
    );
    if (label?.textContent) return label.textContent.trim();
  }

  const wrapping = radio.closest("label");
  if (wrapping) {
    const clone = wrapping.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("input").forEach((el) => el.remove());
    const text = clone.textContent?.trim();
    if (text) return text;
  }

  const parent = radio.parentElement;
  if (parent) {
    const texts = Array.from(parent.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent?.trim())
      .filter(Boolean);
    if (texts.length > 0) return texts.join(" ");
  }

  return radio.value || null;
}

function buildFillPairs(): Array<{
  decision: AutofillDecision;
  descriptor: FieldDescriptor;
}> {
  return latestDecisions
    .map((decision, i) => {
      const descriptor = latestFields[i];
      if (!descriptor) return null;
      return { decision, descriptor };
    })
    .filter(
      (p): p is { decision: AutofillDecision; descriptor: FieldDescriptor } =>
        p !== null,
    );
}

// ─── Background Communication ────────────────────────────────────────────────

async function reportReady(): Promise<void> {
  try {
    const response = await sendMessage({
      type: "CONTENT_SCRIPT_READY",
      payload: {
        url: window.location.href,
        domain: window.location.hostname,
        timestamp: Date.now(),
      },
    });

    if (response.success) {
      log.info("Connected to background worker.");
    }
  } catch (error) {
    log.warn("Could not connect to background worker:", error);
  }
}

async function sendFieldsDetected(
  fields: FieldDescriptor[],
  classifications: FieldClassification[],
  decisions: AutofillDecision[],
): Promise<void> {
  const payload: FieldsDetectedPayload = {
    url: window.location.href,
    domain: window.location.hostname,
    fields,
    classifications,
    decisions,
    detectedAt: Date.now(),
  };

  try {
    await sendMessage({ type: "FIELDS_DETECTED", payload });
  } catch (error) {
    log.warn("Failed to send FIELDS_DETECTED:", error);
  }
}

async function runAiEnhancedFill(mode: FillMode): Promise<void> {
  try {
    const unknownFields: Array<{
      index: number;
      fieldId: string;
      label: string | null;
      name: string | null;
      placeholder: string | null;
      context: string | null;
      fingerprint: string;
    }> = [];

    latestClassifications.forEach((classification, index) => {
      if (classification.isSensitive) return;
      if (classification.canonicalField !== "UNKNOWN") return;

      const descriptor = latestFields[index];
      if (!descriptor) return;

      const fingerprint = [
        (descriptor.label ?? "").toLowerCase().trim(),
        (descriptor.htmlName ?? "").toLowerCase().trim(),
        (descriptor.placeholder ?? "").toLowerCase().trim(),
        (descriptor.parentSectionLabel ?? "").toLowerCase().trim(),
      ].join("||");

      unknownFields.push({
        index,
        fieldId: descriptor.id,
        label: descriptor.label,
        name: descriptor.htmlName,
        placeholder: descriptor.placeholder,
        context: descriptor.parentSectionLabel,
        fingerprint,
      });
    });

    if (unknownFields.length > 0) {
      log.info(
        `Sending ${unknownFields.length} unknown fields for AI classification`,
      );

      const classifyResponse = await sendMessage({
        type: "AI_CLASSIFY_FIELDS",
        payload: {
          fields: unknownFields.map((f) => ({
            fieldId: f.fieldId,
            label: f.label,
            name: f.name,
            placeholder: f.placeholder,
            context: f.context,
            fingerprint: f.fingerprint,
          })),
        },
      });

      const classifyTyped = classifyResponse as {
        success: boolean;
        data?: {
          results: Array<{
            fieldId: string;
            canonicalField: string;
            confidence: number;
            reasoning: string;
          }>;
        };
      };

      if (classifyTyped.success && classifyTyped.data) {
        let reclassifiedCount = 0;

        for (const result of classifyTyped.data.results) {
          if (result.canonicalField === "UNKNOWN") continue;

          const fieldEntry = unknownFields.find(
            (f) => f.fieldId === result.fieldId,
          );
          if (!fieldEntry) continue;

          const classification = latestClassifications[fieldEntry.index];
          if (!classification) continue;

          (classification as any).canonicalField = result.canonicalField;
          (classification as any).confidence = result.confidence;
          (classification as any).resolvedAtLevel = 8;
          (classification as any).shouldAutofill = true;
          (classification as any).shouldLearn = true;
          (classification as any).reasons = [
            {
              type: "ai_classification",
              description:
                result.reasoning || `AI classified as ${result.canonicalField}`,
              contribution: result.confidence,
            },
          ];

          reclassifiedCount++;
          log.info(
            `AI reclassified "${fieldEntry.label}" as ${result.canonicalField} (${Math.round(result.confidence * 100)}%)`,
          );
        }

        if (reclassifiedCount > 0) {
          log.info(
            `${reclassifiedCount} fields reclassified by AI — refilling`,
          );

          const newMatches = matching.matchBatch(
            latestFields,
            latestClassifications,
            activeProfile,
            latestContext,
          );

          const newDecisions = latestFields.map((descriptor, i) => {
            const classification = latestClassifications[i];
            const match = newMatches[i];
            if (!classification || !match) return latestDecisions[i]!;

            return confidenceEngine.decide({
              descriptor,
              classification,
              preferences: userPreferences,
              matchedValue: match.matchedValue,
              selectionReason: match.selectionReason,
            });
          });

          let newFills = 0;
          for (const fieldEntry of unknownFields) {
            const decision = newDecisions[fieldEntry.index];
            const descriptor = latestFields[fieldEntry.index];
            if (!decision || !descriptor) continue;
            if (!decision.fieldMatch.matchedValue) continue;

            if (mode === "autofill_only" && decision.action !== "autofill")
              continue;
            if (
              mode === "all" &&
              decision.action !== "autofill" &&
              decision.action !== "suggest"
            )
              continue;

            let element: Element | null = null;
            try {
              element = document.querySelector(descriptor.selector);
            } catch {
              continue;
            }
            if (!element) continue;

            if (element instanceof HTMLInputElement && element.value.trim())
              continue;
            if (element instanceof HTMLTextAreaElement && element.value.trim())
              continue;

            const outcome = fillElement(
              element,
              decision.fieldMatch.matchedValue,
            );
            if (outcome.ok) {
              newFills++;
              try {
                highlightFilledElement(element);
              } catch {
                /* decorative */
              }
            }
          }

          if (newFills > 0) {
            log.info(`AI enabled ${newFills} additional field fills`);
          }

          latestDecisions = newDecisions;
        }
      }
    }

    await runAiOptionFills(mode);
  } catch (err) {
    log.warn("AI enhanced fill failed:", err);
  }
}

async function sendMessage<T>(
  message: ExtensionMessage<T>,
): Promise<ExtensionResponse> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response: unknown) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response as ExtensionResponse);
      });
    } catch (error) {
      reject(error);
    }
  });
}

// ─── Listen for Messages from Background ─────────────────────────────────────

function isMessage(message: unknown): message is ExtensionMessage {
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
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: unknown) => void,
  ) => {
    if (!isMessage(message)) return false;

    switch (message.type) {
      case "PING": {
        sendResponse({ success: true, data: { alive: true } });
        break;
      }

      case "GET_DETECTED_FIELDS": {
        sendResponse({
          success: true,
          data: {
            fields: latestFields,
            classifications: latestClassifications,
            decisions: latestDecisions,
            domain: window.location.hostname,
            detectedAt: Date.now(),
          },
        });
        break;
      }

      case "PROFILE_UPDATED": {
        void loadActiveProfile();
        sendResponse({ success: true });
        break;
      }

      case "LEARNED_DATA_UPDATED": {
        void loadLearnedData();
        sendResponse({ success: true });
        break;
      }

      case "SETTINGS_UPDATED": {
        const payload = message.payload as SettingsUpdatedPayload | undefined;
        if (payload?.settings) {
          log.info("Settings updated — reapplying");
          applySettings(payload.settings);
        }
        sendResponse({ success: true });
        break;
      }

      // Graceful handler to silence the AUTH_STATE_CHANGED spam in content console
      case "AUTH_STATE_CHANGED": {
        sendResponse({ success: true });
        break;
      }

      // Live reload of UI state when a cloud synchronization finishes
      case "SYNC_COMPLETE": {
        log.info(
          "Cloud sync complete — refreshing active profile and re-scanning",
        );
        void loadActiveProfile();
        sendResponse({ success: true });
        break;
      }

      case "FILL_FORM_REQUEST": {
        const payload = message.payload as FillFormRequestPayload | undefined;
        const mode: FillMode =
          payload?.mode === "autofill_only" ? "autofill_only" : "all";

        try {
          // 🚨 FORCE LIVE SCAN FIRST: Ensures visibility state is completely fresh
          // before executing autofill on SPA multi-step transitions.
          runLiveRescan();

          const summary = performFillSync(mode);
          sendResponse({ success: true, data: { summary } });
        } catch (error) {
          log.warn("Fill failed:", error);
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : "Fill failed",
          });
        }

        if (intelligence.isAiEnabled()) {
          setTimeout(() => {
            void runAiEnhancedFill(mode);
          }, 100);
        }
        break;
      }
      default: {
        log.warn(`Unknown message type: ${message.type}`);
        sendResponse({ success: false, error: "Unknown message type" });
      }
    }

    return true;
  },
);

// ─── Page Unload Cleanup ─────────────────────────────────────────────────────

window.addEventListener("beforeunload", () => {
  batchTrigger.stop();
  debugOverlayManager.destroy();
  detector?.stop?.();
});

// ─── Start ───────────────────────────────────────────────────────────────────

const RESTRICTED_PROTOCOLS = [
  "chrome:",
  "chrome-extension:",
  "about:",
  "data:",
];

if (
  !RESTRICTED_PROTOCOLS.some((protocol) =>
    window.location.protocol.startsWith(protocol.replace(":", "")),
  )
) {
  initialize();
} else {
  log.info("Restricted page — skipping initialization.");
}

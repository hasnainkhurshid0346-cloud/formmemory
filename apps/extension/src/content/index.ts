/**
 * Fyllo Content Script
 *
 * Runs inside every webpage the user visits. Responsibilities:
 *   1. Detect form fields
 *   2. Classify each field
 *   3. Build a FormContext for safety decisions
 *   4. Match classifications against the active user profile
 *   5. Decide the action for each matched field
 *   6. Report everything to the background worker
 *   7. React to profile, learned-data, and settings changes
 *   8. Fill the form when the user clicks Fill Form
 *   9. Queue new values for the batch learning prompt
 *   10. Offer to restore a previous session via FormRecoveryManager
 *   11. Render debug overlays when debug mode is enabled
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
} from '@formmemory/types';
import { AutofillEngine, type FillMode } from '../autofill/AutofillEngine';
import { ConfidenceEngine } from '../confidence/ConfidenceEngine';
import { FormDetector } from '../detection/FormDetector';
import { debugOverlayManager } from '../debug/DebugOverlay';
import { FieldIntelligenceEngine } from '../intelligence/FieldIntelligenceEngine';
import { buildLearnedDataSnapshot } from '../intelligence/levels/Level7LearnedAliases';
import { LearningEngine } from '../learning/LearningEngine';
import { batchLearningQueue } from '../learning/BatchLearningQueue';
import { BatchTriggerDetector } from '../learning/BatchTriggerDetector';
import { BatchLearningPrompt } from '../learning/BatchLearningPrompt';
import { MatchingEngine } from '../matching/MatchingEngine';
import { FormRecoveryManager } from '../recovery/FormRecoveryManager';
import { buildFormContext, type FormContext } from '../safety/FormContext';
import { createLogger } from '../shared/logger';
import type {
  ExtensionMessage,
  ExtensionResponse,
  FieldsDetectedPayload,
  FillFormRequestPayload,
  SettingsUpdatedPayload,
} from '../shared/messages';

const log = createLogger('Content');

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
  domain: '',
  fieldCount: 0,
  dangerZones: {
    hasPaymentContext: false,
    hasPasswordContext: false,
    hasIdentityDocumentContext: false,
  },
};

let userPreferences: Pick<UserPreferences, 'autofillMode' | 'safeMode' | 'debugMode'> = {
  autofillMode: 'suggest',
  safeMode: false,
  debugMode: false,
};

let activeProfile: UserProfile | null = null;

// ─── Batch Learning Setup (Fyllo v2) ─────────────────────────────────────────
//
// Circular reference: batchPrompt.onSessionDismiss needs batchTrigger,
// batchTrigger.onTrigger needs batchPrompt.
// We solve this by declaring batchTrigger with `let` first, then instantiating
// batchPrompt (which captures the reference), then assigning batchTrigger.

let batchTrigger: BatchTriggerDetector;

const batchPrompt = new BatchLearningPrompt({
  onSaveAll: async (entries) => {
    log.info(`Saving ${entries.length} entries from batch prompt`);
    for (const entry of entries) {
      try {
        await sendMessage({
          type: 'SAVE_LEARNED_VALUE',
          payload: {
            canonicalField: entry.canonicalField,
            value: entry.value,
            label: entry.label,
          },
        });

        // Also record the alias for this field's label
        if (entry.descriptor.label) {
          await sendMessage({
            type: 'RECORD_LEARNED_ALIAS',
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
    log.info('Batch save complete');
  },
  onDismiss: () => {
    log.info('User dismissed batch prompt');
  },
  onSessionDismiss: () => {
    log.info('Muting batch trigger for the rest of this session');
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
});

batchTrigger.start();

// ─── Learning Engine ─────────────────────────────────────────────────────────

const learningEngine = new LearningEngine({
  batchTrigger,
  onSaveApproved: async ({ canonicalField, value, label }) => {
    try {
      const response = await sendMessage({
        type: 'SAVE_LEARNED_VALUE',
        payload: { canonicalField, value, label },
      });
      if (!response.success) {
        log.warn('Learning save failed:', response.error);
      }
    } catch (error) {
      log.warn('Learning save error:', error);
    }
  },
});

// ─── Recovery Manager ────────────────────────────────────────────────────────

const recoveryManager = new FormRecoveryManager({
  fetchRecoverableSession: async ({ domain, formIdentifier }) => {
    try {
      const response = await sendMessage({
        type: 'RECOVERY_GET_SESSION',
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
        type: 'RECOVERY_SAVE_SNAPSHOT',
        payload,
      });
    } catch (error) {
      log.warn('Snapshot save error:', error);
    }
  },
  markRestored: async (sessionId) => {
    try {
      await sendMessage({
        type: 'RECOVERY_MARK_RESTORED',
        payload: { sessionId },
      });
    } catch {
      // ignore
    }
  },
  markDiscarded: async (sessionId) => {
    try {
      await sendMessage({
        type: 'RECOVERY_MARK_DISCARDED',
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
    const response = await sendMessage({ type: 'GET_SETTINGS' });
    if (response.success && response.data) {
      applySettings(response.data as UserPreferences);
    }
  } catch {
    // fall back to defaults
  }
}

/**
 * Apply a new settings object to the running engines and preferences.
 * Called on initial load and whenever SETTINGS_UPDATED arrives.
 */
function applySettings(settings: UserPreferences): void {
  const wasDebugMode = userPreferences.debugMode;

  userPreferences = {
    autofillMode: settings.autofillMode,
    safeMode: settings.safeMode,
    debugMode: settings.debugMode,
  };

  learningEngine.setEnabled(settings.learningEnabled !== false);

  // If debug mode was just turned OFF, destroy all overlays immediately
  if (wasDebugMode && !settings.debugMode) {
    debugOverlayManager.destroy();
    log.info('Debug mode disabled — overlays removed');
  }

  // If debug mode was just turned ON and we have fields, render immediately
  if (!wasDebugMode && settings.debugMode && latestFields.length > 0) {
    debugOverlayManager.render(latestFields, latestClassifications, latestDecisions);
    log.info('Debug mode enabled — rendering overlays');
  }

  // Rerun the pipeline so classification/decision reflect the new mode
  if (latestFields.length > 0) {
    reprocessLatestFields();
  }
}

async function loadActiveProfile(): Promise<void> {
  try {
    const response = await sendMessage({ type: 'GET_ACTIVE_PROFILE' });
    if (response.success && response.data) {
      const data = response.data as { profile: UserProfile | null };
      activeProfile = data.profile;
      log.info(
        `Loaded active profile: ${activeProfile?.name ?? 'none'} ` +
          `(${activeProfile?.fields.length ?? 0} fields)`
      );

      learningEngine.updateProfile(activeProfile);

      if (latestFields.length > 0) {
        reprocessLatestFields();
      }
    }
  } catch (error) {
    log.warn('Failed to load active profile:', error);
  }
}

async function loadLearnedData(): Promise<void> {
  try {
    const response = await sendMessage({ type: 'GET_LEARNED_DATA' });
    if (response.success && response.data) {
      const data = response.data as {
        corrections: FieldCorrection[];
        aliases: FieldAlias[];
      };
      const snapshot = buildLearnedDataSnapshot(data.corrections, data.aliases);
      intelligence.setLearnedData(snapshot);
      log.info(
        `Loaded learned data: ${data.corrections.length} corrections, ` +
          `${data.aliases.length} aliases`
      );

      if (latestFields.length > 0) {
        reprocessLatestFields();
      }
    }
  } catch (error) {
    log.warn('Failed to load learned data:', error);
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
  const matches = matching.matchBatch(fields, classifications, activeProfile, context);

  const decisions = fields.map((descriptor, i) => {
    const classification = classifications[i];
    const match = matches[i];

    if (!classification || !match) {
      throw new Error(`Missing classification/match for field ${descriptor.id}`);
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

  const willFill = decisions.filter((d) => d.action === 'autofill').length;
  const willSuggest = decisions.filter((d) => d.action === 'suggest').length;
  const willAsk = decisions.filter((d) => d.action === 'ask').length;
  const withValues = decisions.filter((d) => d.fieldMatch.matchedValue !== null).length;

  log.info(
    `Processed ${fields.length} fields in ${duration.toFixed(1)}ms — ` +
      `${withValues} have values · ${willFill} autofill · ${willSuggest} suggest · ` +
      `${willAsk} ask · danger zones: ${JSON.stringify(context.dangerZones)}`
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

  // Debug overlays
  if (userPreferences.debugMode) {
    debugOverlayManager.render(fields, classifications, decisions);
  } else {
    debugOverlayManager.destroy();
  }
}

function reprocessLatestFields(): void {
  if (latestFields.length === 0) return;
  log.info('Reprocessing fields after data change');
  processFields([...latestFields]);
}

function readValueFromDom(descriptor: FieldDescriptor): string {
  let element: Element | null = null;
  try {
    element = document.querySelector(descriptor.selector);
  } catch {
    return '';
  }

  if (element instanceof HTMLInputElement) return element.value;
  if (element instanceof HTMLTextAreaElement) return element.value;
  if (element instanceof HTMLSelectElement) {
    const option = element.options[element.selectedIndex];
    return option?.text ?? element.value;
  }
  return '';
}

// ─── Autofill Execution ──────────────────────────────────────────────────────

function performFill(mode: FillMode): ReturnType<typeof autofillEngine.fill> {
  const pairs = latestDecisions
    .map((decision, i) => {
      const descriptor = latestFields[i];
      if (!descriptor) return null;
      return { decision, descriptor };
    })
    .filter(
      (p): p is { decision: AutofillDecision; descriptor: FieldDescriptor } =>
        p !== null
    );

  const summary = autofillEngine.fill(pairs, latestContext, mode);
  log.info(
    `Fill complete — filled ${summary.filled}, skipped ${summary.skipped}, ` +
      `failed ${summary.failed}`
  );

  void recoveryManager.onFormStateChanged({
    descriptors: latestFields,
    classifications: latestClassifications,
    context: latestContext,
    currentValueForField: readValueFromDom,
  });

  return summary;
}

// ─── Background Communication ────────────────────────────────────────────────

async function reportReady(): Promise<void> {
  try {
    const response = await sendMessage({
      type: 'CONTENT_SCRIPT_READY',
      payload: {
        url: window.location.href,
        domain: window.location.hostname,
        timestamp: Date.now(),
      },
    });

    if (response.success) {
      log.info('Connected to background worker.');
    }
  } catch (error) {
    log.warn('Could not connect to background worker:', error);
  }
}

async function sendFieldsDetected(
  fields: FieldDescriptor[],
  classifications: FieldClassification[],
  decisions: AutofillDecision[]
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
    await sendMessage({ type: 'FIELDS_DETECTED', payload });
  } catch (error) {
    log.warn('Failed to send FIELDS_DETECTED:', error);
  }
}

async function sendMessage<T>(
  message: ExtensionMessage<T>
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
    typeof message === 'object' &&
    message !== null &&
    'type' in message &&
    typeof (message as Record<string, unknown>)['type'] === 'string'
  );
}

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: unknown) => void
  ) => {
    if (!isMessage(message)) return false;

    switch (message.type) {
      case 'PING': {
        sendResponse({ success: true, data: { alive: true } });
        break;
      }

      case 'GET_DETECTED_FIELDS': {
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

      case 'PROFILE_UPDATED': {
        void loadActiveProfile();
        sendResponse({ success: true });
        break;
      }

      case 'LEARNED_DATA_UPDATED': {
        void loadLearnedData();
        sendResponse({ success: true });
        break;
      }

      case 'SETTINGS_UPDATED': {
        const payload = message.payload as SettingsUpdatedPayload | undefined;
        if (payload?.settings) {
          log.info('Settings updated — reapplying');
          applySettings(payload.settings);
        }
        sendResponse({ success: true });
        break;
      }

      case 'FILL_FORM_REQUEST': {
        const payload = message.payload as FillFormRequestPayload | undefined;
        const mode: FillMode =
          payload?.mode === 'autofill_only' ? 'autofill_only' : 'all';

        try {
          const summary = performFill(mode);
          sendResponse({ success: true, data: { summary } });
        } catch (error) {
          log.warn('Fill failed:', error);
          sendResponse({
            success: false,
            error: error instanceof Error ? error.message : 'Fill failed',
          });
        }
        break;
      }

      default: {
        log.warn(`Unknown message type: ${message.type}`);
        sendResponse({ success: false, error: 'Unknown message type' });
      }
    }

    return true;
  }
);

// ─── Page Unload Cleanup ─────────────────────────────────────────────────────

window.addEventListener('beforeunload', () => {
  batchTrigger.stop();
  debugOverlayManager.destroy();
  detector?.stop?.();
});

// ─── Start ───────────────────────────────────────────────────────────────────

const RESTRICTED_PROTOCOLS = ['chrome:', 'chrome-extension:', 'about:', 'data:'];

if (
  !RESTRICTED_PROTOCOLS.some((protocol) =>
    window.location.protocol.startsWith(protocol.replace(':', ''))
  )
) {
  initialize();
} else {
  log.info('Restricted page — skipping initialization.');
}
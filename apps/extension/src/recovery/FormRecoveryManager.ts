/**
 * FormRecoveryManager
 *
 * Orchestrates recovery on the content script side:
 *   - Computes the current form's fingerprint
 *   - Requests a matching session from the background worker
 *   - If one exists, prompts the user with the RecoveryPrompt
 *   - On approval, restores fields via SnapshotRestorer
 *
 * Also owns the SnapshotRecorder — as fields change on the page, it
 * requests captures that get forwarded to the background for storage.
 *
 * The manager only prompts ONCE per page load. If the user dismisses,
 * we do not nag on the same page.
 */

import type { FieldClassification, FieldDescriptor, UUID } from '@formmemory/types';
import { hashFormStructure } from '@formmemory/shared';
import { createLogger } from '../shared/logger';
import type { FormContext } from '../safety/FormContext';
import { showRecoveryPrompt } from './RecoveryPrompt';
import { SnapshotRecorder } from './SnapshotRecorder';
import { SnapshotRestorer } from './SnapshotRestorer';

const log = createLogger('Recovery');

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FormRecoveryManagerOptions {
  fetchRecoverableSession: (params: {
    domain: string;
    formIdentifier: string;
  }) => Promise<{
    sessionId: UUID;
    fields: Array<{ selector: string; value: string }>;
    savedAt: number;
  } | null>;

  saveSnapshot: (payload: {
    domain: string;
    url: string;
    formIdentifier: string;
    fields: Array<{
      selector: string;
      canonicalField: FieldClassification['canonicalField'] | null;
      value: string;
    }>;
  }) => Promise<void>;

  markRestored: (sessionId: UUID) => Promise<void>;
  markDiscarded: (sessionId: UUID) => Promise<void>;
}

// ─── Manager ─────────────────────────────────────────────────────────────────

export class FormRecoveryManager {
  private restorer = new SnapshotRestorer();
  private recorder: SnapshotRecorder;
  private hasPromptedThisPageLoad = false;

  constructor(private options: FormRecoveryManagerOptions) {
    this.recorder = new SnapshotRecorder({
      onCapture: async (payload) => {
        await this.options.saveSnapshot(payload);
      },
    });
  }

  async onFormStateChanged(params: {
    descriptors: FieldDescriptor[];
    classifications: FieldClassification[];
    context: FormContext;
    currentValueForField: (descriptor: FieldDescriptor) => string;
  }): Promise<void> {
    if (params.descriptors.length === 0) {
      log.info('onFormStateChanged called with 0 descriptors — skipping');
      return;
    }

    const fingerprint = await this.computeFingerprint(params.descriptors);
    log.info(
      `onFormStateChanged: ${params.descriptors.length} fields, ` +
        `fingerprint=${fingerprint.slice(0, 8)}, domain=${params.context.domain}`
    );

    const candidates = params.descriptors.map((descriptor, i) => ({
      descriptor,
      classification: params.classifications[i]!,
      currentValue: params.currentValueForField(descriptor),
    }));

    const nonEmptyCount = candidates.filter(
      (c) => c.currentValue && c.currentValue.trim().length > 0
    ).length;
    log.info(`  → ${nonEmptyCount} of ${candidates.length} candidates have non-empty values`);

    this.recorder.scheduleCapture({
      context: params.context,
      formIdentifier: fingerprint,
      candidates,
    });

    if (this.hasPromptedThisPageLoad) {
      log.info('  → skipping recovery prompt (already prompted this page load)');
      return;
    }

    const session = await this.options.fetchRecoverableSession({
      domain: params.context.domain,
      formIdentifier: fingerprint,
    });

    if (!session) {
      log.info(`  → no recoverable session for fingerprint ${fingerprint.slice(0, 8)}`);
      return;
    }

    if (session.fields.length === 0) {
      log.info('  → recoverable session has 0 fields, ignoring');
      return;
    }

    this.hasPromptedThisPageLoad = true;
    log.info(
      `  → offering recovery: ${session.fields.length} fields, saved ${
        Math.round((Date.now() - session.savedAt) / 1000)
      }s ago`
    );

    showRecoveryPrompt({
      fieldCount: session.fields.length,
      savedAt: session.savedAt,
      onRestore: () => {
        const summary = this.restorer.restore(session.fields);
        log.info(
          `Recovery complete: restored ${summary.restored}, failed ${summary.failed}`
        );
        void this.options.markRestored(session.sessionId);
      },
      onDiscard: () => {
        log.info('User discarded recovery prompt');
        void this.options.markDiscarded(session.sessionId);
      },
    });
  }

  stop(): void {
    this.recorder.cancel();
  }

  private async computeFingerprint(descriptors: FieldDescriptor[]): Promise<string> {
    return hashFormStructure(
      descriptors.map((d) => ({
        type: d.htmlType,
        name: d.htmlName,
      }))
    );
  }
}
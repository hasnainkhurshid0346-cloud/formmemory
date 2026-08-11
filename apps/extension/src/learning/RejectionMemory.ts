/**
 * RejectionMemory
 *
 * WHAT: Remembers when a user clicked "Not now" on a learning prompt
 *       so we do not ask them the same question repeatedly.
 * WHY:  Nagging users about the same value is worse than never prompting.
 *       Respecting a rejection is a trust signal.
 * HOW:  Store per-domain-per-value-hash rejection timestamps in
 *       chrome.storage.local. Rejections expire after 30 days.
 *
 * We store the value HASH, not the value. A hash lets us match the
 * same-value question without exposing the value in extension storage.
 */

import { hashValue } from '@formmemory/shared';

const STORAGE_KEY = 'learning_rejections';
const REJECTION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// ─── Types ────────────────────────────────────────────────────────────────────

interface StoredRejection {
  domain: string;
  valueHash: string;
  canonicalField: string;
  rejectedAt: number;
}

type RejectionStore = Record<string, StoredRejection>;

// ─── API ─────────────────────────────────────────────────────────────────────

export class RejectionMemory {
  /**
   * Record that the user rejected saving a specific value on a specific domain
   * for a specific field type.
   */
  async record(params: {
    domain: string;
    value: string;
    canonicalField: string;
  }): Promise<void> {
    const valueHash = await hashValue(params.value, params.domain);
    const key = this.buildKey(params.domain, valueHash, params.canonicalField);

    const store = await this.loadStore();
    store[key] = {
      domain: params.domain,
      valueHash,
      canonicalField: params.canonicalField,
      rejectedAt: Date.now(),
    };

    await this.saveStore(store);
  }

  /**
   * Check whether the user previously rejected this exact value on this domain
   * for this field type. Also opportunistically prunes expired rejections.
   */
  async isRejected(params: {
    domain: string;
    value: string;
    canonicalField: string;
  }): Promise<boolean> {
    const valueHash = await hashValue(params.value, params.domain);
    const key = this.buildKey(params.domain, valueHash, params.canonicalField);

    const store = await this.loadStore();
    const entry = store[key];

    if (!entry) return false;

    // Check expiration
    if (Date.now() - entry.rejectedAt > REJECTION_TTL_MS) {
      delete store[key];
      await this.saveStore(store);
      return false;
    }

    return true;
  }

  /**
   * Clear all rejections. Called when the user makes a meaningful profile
   * change so old rejections do not block new learning opportunities.
   */
  async clearAll(): Promise<void> {
    await chrome.storage.local.remove(STORAGE_KEY);
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private buildKey(domain: string, valueHash: string, canonicalField: string): string {
    return `${domain}::${canonicalField}::${valueHash}`;
  }

  private async loadStore(): Promise<RejectionStore> {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return (result[STORAGE_KEY] as RejectionStore | undefined) ?? {};
  }

  private async saveStore(store: RejectionStore): Promise<void> {
    await chrome.storage.local.set({ [STORAGE_KEY]: store });
  }
}

export const rejectionMemory = new RejectionMemory();
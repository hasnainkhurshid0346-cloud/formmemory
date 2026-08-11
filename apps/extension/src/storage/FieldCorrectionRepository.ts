/**
 * FieldCorrectionRepository
 *
 * WHAT: Typed CRUD for FieldCorrection records in IndexedDB.
 * WHY:  When a user tells FormMemory "this field is X, not Y" we remember
 *       it forever for that domain.
 * HOW:  Uses LocalDB wrappers. The label + domain combination is unique —
 *       there is only ever one correction per (label, domain) pair. A new
 *       correction for the same label + domain overwrites the previous one.
 */

import { normalizeForAliasMatch } from '../detection/taxonomy';
import type {
  CanonicalFieldType,
  FieldCorrection,
  Timestamp,
  UUID,
} from '@formmemory/types';
import { localDB, promisifyRequest, promisifyTransaction, STORES } from './LocalDB';
import { generateUUID } from './uuid';

// ─── Stored Shape ────────────────────────────────────────────────────────────

export interface StoredFieldCorrection {
  id: UUID;
  userId: UUID | null;
  originalAlias: string;
  normalizedText: string;
  originalClassification: CanonicalFieldType | 'UNKNOWN';
  correctedField: CanonicalFieldType;
  /** null means "applies to any domain" — currently we always scope to domain */
  domain: string | null;
  createdAt: Timestamp;
  syncedAt: Timestamp | null;
}

// ─── Input Types ─────────────────────────────────────────────────────────────

export interface CreateCorrectionInput {
  originalAlias: string;
  originalClassification: CanonicalFieldType | 'UNKNOWN';
  correctedField: CanonicalFieldType;
  domain: string;
  userId?: UUID | null;
}

// ─── Repository ──────────────────────────────────────────────────────────────

export class FieldCorrectionRepository {
  /**
   * Save (or replace) the correction for a label on a domain.
   */
  async upsert(input: CreateCorrectionInput): Promise<StoredFieldCorrection> {
    const normalizedText = normalizeForAliasMatch(input.originalAlias);
    if (!normalizedText) {
      throw new Error('Cannot create correction with empty normalized text');
    }

    // Look for an existing correction for the same (label, domain)
    const existing = await this.findExisting(normalizedText, input.domain);

    const tx = await localDB.writeTransaction(STORES.fieldCorrections);
    const store = tx.objectStore(STORES.fieldCorrections);

    if (existing) {
      const updated: StoredFieldCorrection = {
        ...existing,
        originalClassification: input.originalClassification,
        correctedField: input.correctedField,
        createdAt: Date.now(),
      };
      await promisifyRequest(store.put(updated));
      await promisifyTransaction(tx);
      return updated;
    }

    const correction: StoredFieldCorrection = {
      id: generateUUID(),
      userId: input.userId ?? null,
      originalAlias: input.originalAlias,
      normalizedText,
      originalClassification: input.originalClassification,
      correctedField: input.correctedField,
      domain: input.domain,
      createdAt: Date.now(),
      syncedAt: null,
    };

    await promisifyRequest(store.add(correction));
    await promisifyTransaction(tx);
    return correction;
  }

  /**
   * Find corrections for a specific normalized label on a specific domain.
   * Returns null if no exact match.
   */
  async findForLabelAndDomain(
    normalizedText: string,
    domain: string
  ): Promise<StoredFieldCorrection | null> {
    return this.findExisting(normalizedText, domain);
  }

  /**
   * Find every correction in storage. Used to prime Level 7 lookups.
   */
  async findAll(): Promise<StoredFieldCorrection[]> {
    const tx = await localDB.readTransaction(STORES.fieldCorrections);
    const store = tx.objectStore(STORES.fieldCorrections);
    return (await promisifyRequest(store.getAll())) as StoredFieldCorrection[];
  }

  async deleteAll(): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.fieldCorrections);
    const store = tx.objectStore(STORES.fieldCorrections);
    await promisifyRequest(store.clear());
    await promisifyTransaction(tx);
  }

  toFieldCorrection(stored: StoredFieldCorrection): FieldCorrection {
    return {
      id: stored.id,
      userId: stored.userId,
      originalAlias: stored.originalAlias,
      originalClassification: stored.originalClassification,
      correctedField: stored.correctedField,
      domain: stored.domain,
      createdAt: stored.createdAt,
      syncedAt: stored.syncedAt,
    };
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private async findExisting(
    normalizedText: string,
    domain: string
  ): Promise<StoredFieldCorrection | null> {
    const tx = await localDB.readTransaction(STORES.fieldCorrections);
    const store = tx.objectStore(STORES.fieldCorrections);
    const index = store.index('label_domain');
    const key: [string, string] = [normalizedText, domain];
    const result = (await promisifyRequest(
      index.get(key)
    )) as StoredFieldCorrection | undefined;
    return result ?? null;
  }
}

export const fieldCorrectionRepository = new FieldCorrectionRepository();
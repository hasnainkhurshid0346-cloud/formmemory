/**
 * FieldAliasRepository
 *
 * WHAT: Typed CRUD for FieldAlias records in IndexedDB.
 * WHY:  Learned aliases teach FormMemory that "Academic Institution"
 *       usually means UNIVERSITY. They accumulate through use.
 * HOW:  Uses LocalDB wrappers. Enforces the dedup unique index so we
 *       never store the same alias twice.
 *
 * SOURCE FIELD:
 *   'builtin' — never stored here (built-in aliases live in the taxonomy)
 *   'learned' — added automatically by the Learning Engine
 *   'user'    — added explicitly by user action (Stage 15+ dashboard)
 */

import { normalizeForAliasMatch } from '../detection/taxonomy';
import type {
  AliasSource,
  CanonicalFieldType,
  FieldAlias,
  Timestamp,
  UUID,
} from '@formmemory/types';
import { localDB, promisifyRequest, promisifyTransaction, STORES } from './LocalDB';
import { generateUUID } from './uuid';

// ─── Stored Shape ────────────────────────────────────────────────────────────

export interface StoredFieldAlias {
  id: UUID;
  userId: UUID | null;
  aliasText: string;
  normalizedText: string;
  canonicalField: CanonicalFieldType;
  confidence: number;
  source: AliasSource;
  /** null means "applies to any domain" (global alias) */
  domain: string | null;
  usageCount: number;
  createdAt: Timestamp;
  lastUsedAt: Timestamp;
  syncedAt: Timestamp | null;
}

// ─── Input Types ─────────────────────────────────────────────────────────────

export interface CreateAliasInput {
  aliasText: string;
  canonicalField: CanonicalFieldType;
  confidence: number;
  source: AliasSource;
  domain?: string | null;
  userId?: UUID | null;
}

// ─── Repository ──────────────────────────────────────────────────────────────

export class FieldAliasRepository {
  /**
   * Add an alias if one does not already exist for this (label, canonical, domain).
   * Returns the existing alias if a duplicate would be created.
   */
  async createIfNew(input: CreateAliasInput): Promise<StoredFieldAlias> {
    const normalizedText = normalizeForAliasMatch(input.aliasText);
    if (!normalizedText) {
      throw new Error('Cannot create alias with empty normalized text');
    }

    // Try to find existing
    const existing = await this.findByNormalizedAndDomain(
      normalizedText,
      input.canonicalField,
      input.domain ?? null
    );
    if (existing) {
      // Bump usage count and lastUsedAt on hit
      return this.recordUsage(existing.id);
    }

    const now = Date.now();
    const alias: StoredFieldAlias = {
      id: generateUUID(),
      userId: input.userId ?? null,
      aliasText: input.aliasText,
      normalizedText,
      canonicalField: input.canonicalField,
      confidence: input.confidence,
      source: input.source,
      domain: input.domain ?? null,
      usageCount: 1,
      createdAt: now,
      lastUsedAt: now,
      syncedAt: null,
    };

    const tx = await localDB.writeTransaction(STORES.fieldAliases);
    const store = tx.objectStore(STORES.fieldAliases);

    try {
      await promisifyRequest(store.add(alias));
      await promisifyTransaction(tx);
      return alias;
    } catch (error) {
      // Race condition — another writer just added the same alias
      if (error instanceof DOMException && error.name === 'ConstraintError') {
        const existingAfterRace = await this.findByNormalizedAndDomain(
          normalizedText,
          input.canonicalField,
          input.domain ?? null
        );
        if (existingAfterRace) return existingAfterRace;
      }
      throw error;
    }
  }

  /**
   * Find all aliases matching a normalized label text.
   * Returns both domain-scoped and global aliases in that order.
   */
  async findByNormalizedText(normalizedText: string): Promise<StoredFieldAlias[]> {
    const tx = await localDB.readTransaction(STORES.fieldAliases);
    const store = tx.objectStore(STORES.fieldAliases);
    const index = store.index('normalizedText');
    const all = (await promisifyRequest(index.getAll(normalizedText))) as StoredFieldAlias[];
    return all;
  }

  /**
   * Find every alias in storage. Used to prime the intelligence engine
   * with the user's full corpus.
   *
   * The current volume assumption is low (hundreds at most), so this is fine.
   * If it grows, we will paginate.
   */
  async findAll(): Promise<StoredFieldAlias[]> {
    const tx = await localDB.readTransaction(STORES.fieldAliases);
    const store = tx.objectStore(STORES.fieldAliases);
    return (await promisifyRequest(store.getAll())) as StoredFieldAlias[];
  }

  /**
   * Delete all aliases (used by tests and account-reset flows).
   */
  async deleteAll(): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.fieldAliases);
    const store = tx.objectStore(STORES.fieldAliases);
    await promisifyRequest(store.clear());
    await promisifyTransaction(tx);
  }

  /**
   * Convert a StoredFieldAlias into the shared FieldAlias shape.
   */
  toFieldAlias(stored: StoredFieldAlias): FieldAlias {
    return {
      id: stored.id,
      userId: stored.userId,
      aliasText: stored.aliasText,
      normalizedText: stored.normalizedText,
      canonicalField: stored.canonicalField,
      confidence: stored.confidence,
      source: stored.source,
      domain: stored.domain,
      usageCount: stored.usageCount,
      createdAt: stored.createdAt,
      lastUsedAt: stored.lastUsedAt,
      syncedAt: stored.syncedAt,
    };
  }

  // ─── Internal ────────────────────────────────────────────────────────────

  private async findByNormalizedAndDomain(
    normalizedText: string,
    canonicalField: CanonicalFieldType,
    domain: string | null
  ): Promise<StoredFieldAlias | null> {
    const candidates = await this.findByNormalizedText(normalizedText);
    return (
      candidates.find(
        (a) => a.canonicalField === canonicalField && a.domain === domain
      ) ?? null
    );
  }

  private async recordUsage(id: UUID): Promise<StoredFieldAlias> {
    const tx = await localDB.writeTransaction(STORES.fieldAliases);
    const store = tx.objectStore(STORES.fieldAliases);
    const existing = (await promisifyRequest(store.get(id))) as StoredFieldAlias | undefined;

    if (!existing) throw new Error(`Alias ${id} not found`);

    const updated: StoredFieldAlias = {
      ...existing,
      usageCount: existing.usageCount + 1,
      lastUsedAt: Date.now(),
    };

    await promisifyRequest(store.put(updated));
    await promisifyTransaction(tx);
    return updated;
  }
}

export const fieldAliasRepository = new FieldAliasRepository();
/**
 * FormSessionRepository
 *
 * CRUD for FormSession records in IndexedDB.
 *
 * A session represents one user's in-progress fill of one form. Values are
 * scoped by (domain, formIdentifier). New value updates on the same
 * (domain, fingerprint) replace the existing session rather than creating
 * a new record — this keeps storage tidy and ensures the restore prompt
 * always shows the freshest data.
 */

import type { CanonicalFieldType, FormSession, Timestamp, UUID } from '@formmemory/types';
import { generateUUID } from '../storage/uuid';
import {
  localDB,
  promisifyRequest,
  promisifyTransaction,
  STORES,
} from '../storage/LocalDB';

// ─── Stored Shape ────────────────────────────────────────────────────────────

export interface StoredFormFieldSnapshot {
  id: UUID;
  sessionId: UUID;
  selector: string;
  canonicalField: CanonicalFieldType | null;
  value: string;
  isSafeToRestore: boolean;
  createdAt: Timestamp;
}

export interface StoredFormSession {
  id: UUID;
  userId: UUID | null;
  domain: string;
  url: string;
  formIdentifier: string;
  fields: StoredFormFieldSnapshot[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
  expiresAt: Timestamp;
  isRestored: boolean;
  isDiscarded: boolean;
}

// ─── Input Types ─────────────────────────────────────────────────────────────

export interface UpsertSessionInput {
  domain: string;
  url: string;
  formIdentifier: string;
  fields: Array<{
    selector: string;
    canonicalField: CanonicalFieldType | null;
    value: string;
  }>;
  ttlMs: number;
}

// ─── Repository ──────────────────────────────────────────────────────────────

export class FormSessionRepository {
  /**
   * Insert or update a session for a (domain, formIdentifier).
   * Any existing session for the same key is replaced.
   */
  async upsert(input: UpsertSessionInput): Promise<StoredFormSession> {
    const now = Date.now();

    // Try to find an existing session on this (domain, fingerprint)
    const existing = await this.findByDomainAndFingerprint(
      input.domain,
      input.formIdentifier
    );

    const sessionId = existing?.id ?? generateUUID();

    const fields: StoredFormFieldSnapshot[] = input.fields.map((f) => ({
      id: generateUUID(),
      sessionId,
      selector: f.selector,
      canonicalField: f.canonicalField,
      value: f.value,
      isSafeToRestore: true,
      createdAt: now,
    }));

    const session: StoredFormSession = {
      id: sessionId,
      userId: existing?.userId ?? null,
      domain: input.domain,
      url: input.url,
      formIdentifier: input.formIdentifier,
      fields,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      expiresAt: now + input.ttlMs,
      isRestored: false,
      isDiscarded: false,
    };

    const tx = await localDB.writeTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    await promisifyRequest(store.put(session));
    await promisifyTransaction(tx);

    return session;
  }

  /**
   * Find the (single) session matching a domain and form fingerprint,
   * as long as it is not expired or discarded.
   */
  async findRecoverable(
    domain: string,
    formIdentifier: string
  ): Promise<StoredFormSession | null> {
    const existing = await this.findByDomainAndFingerprint(domain, formIdentifier);
    if (!existing) return null;
    if (existing.isDiscarded) return null;
    if (existing.expiresAt <= Date.now()) return null;
    return existing;
  }

  /**
   * Look up a session ignoring expiration/discard status.
   */
  async findByDomainAndFingerprint(
    domain: string,
    formIdentifier: string
  ): Promise<StoredFormSession | null> {
    const tx = await localDB.readTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    const index = store.index('domain_fingerprint');
    const result = (await promisifyRequest(
      index.get([domain, formIdentifier])
    )) as StoredFormSession | undefined;
    return result ?? null;
  }

  /**
   * Mark a session as restored so it does not prompt again.
   */
  async markRestored(id: UUID): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    const existing = (await promisifyRequest(store.get(id))) as StoredFormSession | undefined;
    if (!existing) return;

    const updated: StoredFormSession = {
      ...existing,
      isRestored: true,
      updatedAt: Date.now(),
    };
    await promisifyRequest(store.put(updated));
    await promisifyTransaction(tx);
  }

  /**
   * Mark a session as discarded so it will not restore again on this device.
   */
  async markDiscarded(id: UUID): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    const existing = (await promisifyRequest(store.get(id))) as StoredFormSession | undefined;
    if (!existing) return;

    const updated: StoredFormSession = {
      ...existing,
      isDiscarded: true,
      updatedAt: Date.now(),
    };
    await promisifyRequest(store.put(updated));
    await promisifyTransaction(tx);
  }

  /**
   * Delete all expired sessions. Called on background startup and periodically.
   * Returns the number of sessions purged.
   */
  async purgeExpired(): Promise<number> {
    const tx = await localDB.writeTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    const index = store.index('expiresAt');
    const now = Date.now();

    // Range for sessions that have already expired
    const range = IDBKeyRange.upperBound(now);
    const request = index.openCursor(range);

    let count = 0;
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = (): void => {
        const cursor = request.result;
        if (cursor) {
          cursor.delete();
          count++;
          cursor.continue();
        } else {
          resolve();
        }
      };
      request.onerror = (): void => reject(request.error);
    });

    await promisifyTransaction(tx);
    return count;
  }

  /**
   * List all sessions (used by dashboard in a later stage).
   */
  async findAll(): Promise<StoredFormSession[]> {
    const tx = await localDB.readTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    return (await promisifyRequest(store.getAll())) as StoredFormSession[];
  }

  /**
   * List all sessions for a specific domain.
   */
  async findByDomain(domain: string): Promise<StoredFormSession[]> {
    const tx = await localDB.readTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    const index = store.index('domain');
    return (await promisifyRequest(index.getAll(domain))) as StoredFormSession[];
  }

  /**
   * Delete a specific session outright.
   */
  async delete(id: UUID): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.formSessions);
    const store = tx.objectStore(STORES.formSessions);
    await promisifyRequest(store.delete(id));
    await promisifyTransaction(tx);
  }

  /**
   * Convert a stored session to the shared FormSession type.
   */
  toFormSession(stored: StoredFormSession): FormSession {
    return {
      id: stored.id,
      userId: stored.userId,
      domain: stored.domain,
      url: stored.url,
      formIdentifier: stored.formIdentifier,
      fields: stored.fields.map((f) => ({
        id: f.id,
        sessionId: f.sessionId,
        selector: f.selector,
        canonicalField: f.canonicalField,
        value: f.value,
        isSafeToRestore: f.isSafeToRestore,
        createdAt: f.createdAt,
      })),
      createdAt: stored.createdAt,
      updatedAt: stored.updatedAt,
      expiresAt: stored.expiresAt,
      isRestored: stored.isRestored,
      isDiscarded: stored.isDiscarded,
    };
  }
}

export const formSessionRepository = new FormSessionRepository();
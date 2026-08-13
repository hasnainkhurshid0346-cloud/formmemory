/**
 * SyncQueue
 *
 * A local FIFO queue of pending sync operations.
 * Stored in IndexedDB via the sync_queue object store.
 *
 * v2: Correctly excludes dead-lettered entries from pending count.
 * v3: Adds purgeDeadEntries() for periodic cleanup.
 */

import { localDB, promisifyRequest, promisifyTransaction, STORES } from '../storage/LocalDB';
import type { SyncEntityType, SyncOperation, SyncQueueEntry } from './SyncTypes';

const MAX_RETRIES = 5;

class SyncQueueImpl {
  async enqueue(
    entityType: SyncEntityType,
    entityId: string,
    operation: SyncOperation,
    payload: Record<string, unknown>
  ): Promise<void> {
    const entry: SyncQueueEntry = {
      id: crypto.randomUUID(),
      entityType,
      entityId,
      operation,
      payload,
      retryCount: 0,
      createdAt: Date.now(),
      lastAttemptAt: null,
      lastError: null,
    };

    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    await promisifyRequest(store.put(entry));
    await promisifyTransaction(tx);
  }

  /**
   * Return only entries that can still be retried.
   * Dead entries (past MAX_RETRIES) are excluded.
   */
  async list(limit = 50): Promise<SyncQueueEntry[]> {
    const tx = await localDB.readTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const all = (await promisifyRequest(store.getAll())) as SyncQueueEntry[];

    const alive = (all ?? []).filter((e) => e.retryCount < MAX_RETRIES);
    alive.sort((a, b) => a.createdAt - b.createdAt);
    return alive.slice(0, limit);
  }

  async markSuccess(id: string): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    await promisifyRequest(store.delete(id));
    await promisifyTransaction(tx);
  }

  async markFailure(id: string, error: string): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const existing = (await promisifyRequest(store.get(id))) as SyncQueueEntry | undefined;

    if (!existing) {
      await promisifyTransaction(tx);
      return;
    }

    existing.retryCount += 1;
    existing.lastAttemptAt = Date.now();
    existing.lastError = error;

    await promisifyRequest(store.put(existing));
    await promisifyTransaction(tx);
  }

  /**
   * Count entries that can still be retried.
   * Excludes dead-lettered entries so the "pending" number stays honest.
   */
  async count(): Promise<number> {
    const tx = await localDB.readTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const all = (await promisifyRequest(store.getAll())) as SyncQueueEntry[];
    return (all ?? []).filter((e) => e.retryCount < MAX_RETRIES).length;
  }

  /**
   * Total entries including dead-lettered ones.
   * Used only for internal diagnostics.
   */
  async totalCount(): Promise<number> {
    const tx = await localDB.readTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const result = await promisifyRequest(store.count());
    return result as number;
  }

  /**
   * Delete entries that have exhausted retries.
   * Call this periodically to keep the queue clean.
   */
  async purgeDeadEntries(): Promise<number> {
    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const all = (await promisifyRequest(store.getAll())) as SyncQueueEntry[];

    const dead = (all ?? []).filter((e) => e.retryCount >= MAX_RETRIES);
    for (const entry of dead) {
      await promisifyRequest(store.delete(entry.id));
    }

    await promisifyTransaction(tx);
    return dead.length;
  }

  async clear(): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    await promisifyRequest(store.clear());
    await promisifyTransaction(tx);
  }
}

export const syncQueue = new SyncQueueImpl();
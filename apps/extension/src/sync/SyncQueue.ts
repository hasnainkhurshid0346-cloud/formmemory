/**
 * SyncQueue
 *
 * A local FIFO queue of pending sync operations.
 * Stored in IndexedDB via the sync_queue object store.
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

  async count(): Promise<number> {
    const tx = await localDB.readTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    const result = await promisifyRequest(store.count());
    return result as number;
  }

  async clear(): Promise<void> {
    const tx = await localDB.writeTransaction(STORES.syncQueue);
    const store = tx.objectStore(STORES.syncQueue);
    await promisifyRequest(store.clear());
    await promisifyTransaction(tx);
  }
}

export const syncQueue = new SyncQueueImpl();
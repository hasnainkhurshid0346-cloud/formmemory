/**
 * ProfileFieldRepository
 *
 * Typed CRUD for ProfileField records in IndexedDB.
 *
 * DELETE SEMANTICS:
 * Field-level deletes are HARD deletes. When a user deletes a stored
 * value, they expect it to be gone. Keeping soft-deleted rows would:
 *   - Block re-adding the same value (unique index conflict)
 *   - Bloat storage over time
 *   - Provide no user-visible benefit
 *
 * DEDUP STRATEGY:
 * The compound index (profileId, canonicalField, valueHash) is unique.
 * That means the same value cannot be added twice for the same profile
 * and canonical type.
 *
 * SYNC (Stage 27):
 * Every mutation enqueues a sync operation. Pulls from Supabase come
 * through upsertFromSync() which does NOT enqueue (avoids infinite loop).
 */

import { hashValue } from '@formmemory/shared';
import type {
  CanonicalFieldType,
  ProfileField,
  Timestamp,
  UUID,
} from '@formmemory/types';
import { localDB, promisifyRequest, promisifyTransaction, STORES } from './LocalDB';
import { generateUUID } from './uuid';
import { syncQueue } from '../sync/SyncQueue';

// ─── Stored Shape ────────────────────────────────────────────────────────────

export interface StoredProfileField {
  id: UUID;
  profileId: UUID;
  userId: UUID | null;
  canonicalField: CanonicalFieldType;
  label: string | null;
  value: string;
  valueHash: string;
  isPreferred: boolean;
  metadata: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;
  syncedAt: Timestamp | null;
}

// ─── Input Types ─────────────────────────────────────────────────────────────

export interface CreateFieldInput {
  profileId: UUID;
  canonicalField: CanonicalFieldType;
  value: string;
  label?: string | null;
  isPreferred?: boolean;
  metadata?: Record<string, unknown>;
  userId?: UUID | null;
}

export interface UpdateFieldInput {
  value?: string;
  label?: string | null;
  isPreferred?: boolean;
  metadata?: Record<string, unknown>;
}

// ─── Repository ──────────────────────────────────────────────────────────────

export class ProfileFieldRepository {
  /**
   * Create a new profile field.
   */
  async create(input: CreateFieldInput): Promise<StoredProfileField> {
    const now = Date.now();
    const valueHash = await hashValue(input.value, input.profileId);

    const field: StoredProfileField = {
      id: generateUUID(),
      profileId: input.profileId,
      userId: input.userId ?? null,
      canonicalField: input.canonicalField,
      label: input.label ?? null,
      value: input.value,
      valueHash,
      isPreferred: input.isPreferred ?? false,
      metadata: input.metadata ?? {},
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
      syncedAt: null,
    };

    const tx = await localDB.writeTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    await promisifyRequest(store.add(field));
    await promisifyTransaction(tx);

    await this.enqueueSync('insert', field.id, {
      profileId: field.profileId,
      canonicalField: field.canonicalField,
      label: field.label,
      value: field.value,
      valueHash: field.valueHash,
      isPreferred: field.isPreferred,
    });

    return field;
  }

  /**
   * Get a field by ID. Returns null if not found.
   */
  async findById(id: UUID): Promise<StoredProfileField | null> {
    const tx = await localDB.readTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    const result = (await promisifyRequest(store.get(id))) as StoredProfileField | undefined;

    return result ?? null;
  }

  /**
   * Find all fields for a given profile.
   */
  async findByProfile(profileId: UUID): Promise<StoredProfileField[]> {
    const tx = await localDB.readTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    const index = store.index('profileId');
    const all = (await promisifyRequest(index.getAll(profileId))) as StoredProfileField[];

    return all.sort((a, b) => a.createdAt - b.createdAt);
  }

  /**
   * Find fields of a specific canonical type across all profiles.
   */
  async findByCanonicalField(
    canonicalField: CanonicalFieldType
  ): Promise<StoredProfileField[]> {
    const tx = await localDB.readTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    const index = store.index('canonicalField');
    const all = (await promisifyRequest(index.getAll(canonicalField))) as StoredProfileField[];

    return all;
  }

  /**
   * Find fields of a specific type within a specific profile.
   */
  async findByProfileAndType(
    profileId: UUID,
    canonicalField: CanonicalFieldType
  ): Promise<StoredProfileField[]> {
    const all = await this.findByProfile(profileId);
    return all.filter((f) => f.canonicalField === canonicalField);
  }

  /**
   * Update an existing field's value or metadata.
   * Recomputes valueHash if value changes.
   */
  async update(id: UUID, input: UpdateFieldInput): Promise<StoredProfileField> {
    const tx = await localDB.writeTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    const existing = (await promisifyRequest(store.get(id))) as StoredProfileField | undefined;

    if (!existing) {
      throw new Error(`Profile field ${id} not found`);
    }

    let valueHash = existing.valueHash;
    if (input.value !== undefined && input.value !== existing.value) {
      valueHash = await hashValue(input.value, existing.profileId);
    }

    const updated: StoredProfileField = {
      ...existing,
      ...(input.value !== undefined && { value: input.value, valueHash }),
      ...(input.label !== undefined && { label: input.label }),
      ...(input.isPreferred !== undefined && { isPreferred: input.isPreferred }),
      ...(input.metadata !== undefined && { metadata: input.metadata }),
      updatedAt: Date.now(),
    };

    await promisifyRequest(store.put(updated));
    await promisifyTransaction(tx);

    await this.enqueueSync('update', id, {
      profileId: updated.profileId,
      canonicalField: updated.canonicalField,
      label: updated.label,
      value: updated.value,
      valueHash: updated.valueHash,
      isPreferred: updated.isPreferred,
    });

    return updated;
  }

  /**
   * Delete a field permanently.
   */
  async delete(id: UUID): Promise<void> {
  const tx = await localDB.writeTransaction(STORES.profileFields);
  const store = tx.objectStore(STORES.profileFields);
  await promisifyRequest(store.delete(id));
  await promisifyTransaction(tx);

  await this.enqueueSync('delete', id);

  // Prevent pull from resurrecting this row while sync is in flight
  const { syncManager } = await import('../sync/SyncManager');
  syncManager.markDeleted(id);
}

  /**
   * Delete all fields belonging to a profile.
   */
  async deleteAllForProfile(profileId: UUID): Promise<void> {
  const fields = await this.findByProfile(profileId);
  const tx = await localDB.writeTransaction(STORES.profileFields);
  const store = tx.objectStore(STORES.profileFields);

  for (const field of fields) {
    await promisifyRequest(store.delete(field.id));
  }

  await promisifyTransaction(tx);

  const { syncManager } = await import('../sync/SyncManager');
  for (const field of fields) {
    await this.enqueueSync('delete', field.id);
    syncManager.markDeleted(field.id);
  }
}

  /**
   * Purge orphaned soft-deleted records.
   */
  async purgeSoftDeletedFields(): Promise<number> {
    const tx = await localDB.writeTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    const all = (await promisifyRequest(store.getAll())) as StoredProfileField[];

    const softDeleted = all.filter((f) => f.deletedAt !== null);
    for (const field of softDeleted) {
      await promisifyRequest(store.delete(field.id));
    }

    await promisifyTransaction(tx);
    return softDeleted.length;
  }

  // ─── Sync Support (Stage 27) ───────────────────────────────────────────

  /**
   * Enqueue a sync operation. Wrapped so a queue failure never blocks the write.
   */
  private async enqueueSync(
    operation: 'insert' | 'update' | 'delete',
    id: UUID,
    data?: {
      profileId?: UUID;
      canonicalField?: CanonicalFieldType;
      label?: string | null;
      value?: string;
      valueHash?: string;
      isPreferred?: boolean;
    }
  ): Promise<void> {
    try {
      await syncQueue.enqueue('profile_field', id, operation, data ?? {});
    } catch {
      // If queue fails, don't block the primary operation
    }
  }

  /**
   * Upsert a field from a sync pull. Does NOT enqueue a push.
   * Last-write-wins based on updatedAt.
   */
  async upsertFromSync(data: {
    id: UUID;
    profileId: UUID;
    userId: string;
    canonicalField: string;
    label: string | null;
    value: string;
    valueHash: string;
    isPreferred: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
  }): Promise<void> {
    const existing = await this.findById(data.id);

    if (existing && existing.updatedAt >= data.updatedAt) {
      return;
    }

    const record: StoredProfileField = {
      id: data.id,
      profileId: data.profileId,
      userId: data.userId as UUID,
      canonicalField: data.canonicalField as CanonicalFieldType,
      label: data.label,
      value: data.value,
      valueHash: data.valueHash,
      isPreferred: data.isPreferred,
      metadata: existing?.metadata ?? {},
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: null,
      syncedAt: Date.now(),
    };

    const tx = await localDB.writeTransaction(STORES.profileFields);
    const store = tx.objectStore(STORES.profileFields);
    await promisifyRequest(store.put(record));
    await promisifyTransaction(tx);
  }

  // ─── Conversion Helper ─────────────────────────────────────────────────

  toProfileField(stored: StoredProfileField): ProfileField {
    return {
      id: stored.id,
      profileId: stored.profileId,
      userId: stored.userId,
      canonicalField: stored.canonicalField,
      label: stored.label,
      value: stored.value,
      valueHash: stored.valueHash,
      isPreferred: stored.isPreferred,
      metadata: stored.metadata,
      createdAt: stored.createdAt,
      updatedAt: stored.updatedAt,
      deletedAt: stored.deletedAt,
      syncedAt: stored.syncedAt,
    };
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────────

export const profileFieldRepository = new ProfileFieldRepository();
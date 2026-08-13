import type { Timestamp, UUID, UserProfile } from '@formmemory/types';
import { localDB, promisifyRequest, promisifyTransaction, STORES } from './LocalDB';
import { generateUUID } from './uuid';
import { syncQueue } from '../sync/SyncQueue';

export interface StoredProfile {
  id: UUID;
  userId: UUID | null;
  name: string;
  description: string | null;
  isDefault: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;
}

export interface CreateProfileInput {
  name: string;
  description?: string | null;
  isDefault?: boolean;
  userId?: UUID | null;
}

export interface UpdateProfileInput {
  name?: string;
  description?: string | null;
  isDefault?: boolean;
}

export class ProfileRepository {
  async create(input: CreateProfileInput): Promise<StoredProfile> {
    const now = Date.now();
    const profile: StoredProfile = {
      id: generateUUID(),
      userId: input.userId ?? null,
      name: input.name,
      description: input.description ?? null,
      isDefault: input.isDefault ?? false,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    const tx = await localDB.writeTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    await promisifyRequest(store.add(profile));
    await promisifyTransaction(tx);

    await this.enqueueSync('insert', profile.id, {
      name: profile.name,
      description: profile.description,
      isDefault: profile.isDefault,
    });

    return profile;
  }

  async findById(id: UUID): Promise<StoredProfile | null> {
    const tx = await localDB.readTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    const result = await promisifyRequest(store.get(id));

    if (!result) return null;
    const profile = result as StoredProfile;
    if (profile.deletedAt !== null) return null;
    return profile;
  }

  async findByIdIncludingDeleted(id: UUID): Promise<StoredProfile | null> {
    const tx = await localDB.readTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    const result = await promisifyRequest(store.get(id));
    if (!result) return null;
    return result as StoredProfile;
  }

  async findAll(): Promise<StoredProfile[]> {
    const tx = await localDB.readTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    const all = (await promisifyRequest(store.getAll())) as StoredProfile[];

    return all
      .filter((p) => p.deletedAt === null)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  async findDefault(): Promise<StoredProfile | null> {
    const all = await this.findAll();
    return all.find((p) => p.isDefault) ?? null;
  }

  async update(id: UUID, input: UpdateProfileInput): Promise<StoredProfile> {
    const tx = await localDB.writeTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    const existing = (await promisifyRequest(store.get(id))) as StoredProfile | undefined;

    if (!existing || existing.deletedAt !== null) {
      throw new Error(`Profile ${id} not found`);
    }

    const updated: StoredProfile = {
      ...existing,
      ...(input.name !== undefined && { name: input.name }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.isDefault !== undefined && { isDefault: input.isDefault }),
      updatedAt: Date.now(),
    };

    await promisifyRequest(store.put(updated));
    await promisifyTransaction(tx);

    await this.enqueueSync('update', id, {
      name: updated.name,
      description: updated.description,
      isDefault: updated.isDefault,
    });

    return updated;
  }

 async softDelete(id: UUID): Promise<void> {
  const tx = await localDB.writeTransaction(STORES.profiles);
  const store = tx.objectStore(STORES.profiles);
  const existing = (await promisifyRequest(store.get(id))) as StoredProfile | undefined;

  if (!existing) {
    throw new Error(`Profile ${id} not found`);
  }

  const updated: StoredProfile = {
    ...existing,
    deletedAt: Date.now(),
    updatedAt: Date.now(),
  };

  await promisifyRequest(store.put(updated));
  await promisifyTransaction(tx);

  await this.enqueueSync('delete', id);

  const { syncManager } = await import('../sync/SyncManager');
  syncManager.markDeleted(id);
}
  async hardDelete(id: UUID): Promise<void> {
  const tx = await localDB.writeTransaction(STORES.profiles);
  const store = tx.objectStore(STORES.profiles);
  await promisifyRequest(store.delete(id));
  await promisifyTransaction(tx);

  await this.enqueueSync('delete', id);

  const { syncManager } = await import('../sync/SyncManager');
  syncManager.markDeleted(id);
}

  private async enqueueSync(
    operation: 'insert' | 'update' | 'delete',
    id: UUID,
    data?: { name?: string; description?: string | null; isDefault?: boolean }
  ): Promise<void> {
    try {
      await syncQueue.enqueue('profile', id, operation, data ?? {});
    } catch {
      // If queue fails, don't block the primary operation
    }
  }

  async upsertFromSync(data: {
    id: UUID;
    userId: string;
    name: string;
    description: string | null;
    isDefault: boolean;
    createdAt: Timestamp;
    updatedAt: Timestamp;
  }): Promise<void> {
    const existing = await this.findByIdIncludingDeleted(data.id);

    if (existing && existing.updatedAt >= data.updatedAt) {
      return;
    }

    const record: StoredProfile = {
      id: data.id,
      userId: data.userId as UUID,
      name: data.name,
      description: data.description,
      isDefault: data.isDefault,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      deletedAt: null,
    };

    const tx = await localDB.writeTransaction(STORES.profiles);
    const store = tx.objectStore(STORES.profiles);
    await promisifyRequest(store.put(record));
    await promisifyTransaction(tx);
  }

  toUserProfile(stored: StoredProfile, fields: UserProfile['fields']): UserProfile {
    return {
      id: stored.id,
      userId: stored.userId,
      name: stored.name,
      description: stored.description,
      isDefault: stored.isDefault,
      fields,
      createdAt: stored.createdAt,
      updatedAt: stored.updatedAt,
      deletedAt: stored.deletedAt,
    };
  }
}

export const profileRepository = new ProfileRepository();
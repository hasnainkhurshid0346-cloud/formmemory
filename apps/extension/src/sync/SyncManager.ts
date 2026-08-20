/**
 * SyncManager
 *
 * Orchestrates bidirectional sync between local IndexedDB and Supabase.
 *
 * PUSH: Processes local queue → uploads encrypted data to Supabase
 * PULL: Downloads new rows from Supabase → decrypts → merges into IndexedDB
 *
 * v2 fix: Tombstone tracking so recently-deleted local records are not
 * re-created by pull operations.
 */

import { supabase } from "../shared/supabaseClient";
import { createLogger } from "../shared/logger";
import { cryptoManager } from "./CryptoManager";
import { syncQueue } from "./SyncQueue";
import { profileRepository } from "../storage/ProfileRepository";
import { profileFieldRepository } from "../storage/ProfileFieldRepository";
import type { SyncStatus } from "./SyncTypes";

const log = createLogger("Sync");

const LAST_SYNC_KEY = "formmemory_last_sync_at";
const SYNC_ENABLED_KEY = "formmemory_sync_enabled";

// Tombstone TTL — how long to remember deletions so pull doesn't resurrect
const TOMBSTONE_TTL_MS = 5 * 60 * 1000; // 5 minutes

class SyncManagerImpl {
  private isRunning = false;
  private lastError: string | null = null;

  // Tombstones: id → timestamp when deleted
  private tombstones = new Map<string, number>();

  async getStatus(): Promise<SyncStatus> {
    const [enabledResult, lastSyncedResult, pending] = await Promise.all([
      chrome.storage.local.get(SYNC_ENABLED_KEY),
      chrome.storage.local.get(LAST_SYNC_KEY),
      syncQueue.count(),
    ]);

    return {
      isEnabled: enabledResult[SYNC_ENABLED_KEY] === true,
      isRunning: this.isRunning,
      lastSyncedAt:
        (lastSyncedResult[LAST_SYNC_KEY] as number | undefined) ?? null,
      pendingCount: pending,
      lastError: this.lastError,
    };
  }

  async setEnabled(enabled: boolean): Promise<void> {
    await chrome.storage.local.set({ [SYNC_ENABLED_KEY]: enabled });
    if (enabled) {
      log.info("Sync enabled — triggering initial sync");
      await this.runSync();
    } else {
      log.info("Sync disabled");
    }
  }

  async isEnabled(): Promise<boolean> {
    const result = await chrome.storage.local.get(SYNC_ENABLED_KEY);
    return result[SYNC_ENABLED_KEY] === true;
  }

  /**
   * Register a deletion so pull won't resurrect this id.
   * Called by repositories after they enqueue a delete.
   */
  markDeleted(entityId: string): void {
    this.tombstones.set(entityId, Date.now());
    this.pruneTombstones();
  }

  /**
   * Remove expired tombstones so the map doesn't grow forever.
   */
  private pruneTombstones(): void {
    const cutoff = Date.now() - TOMBSTONE_TTL_MS;
    for (const [id, ts] of this.tombstones) {
      if (ts < cutoff) {
        this.tombstones.delete(id);
      }
    }
  }

  /**
   * Check if an id was recently deleted locally.
   */
  private isTombstoned(entityId: string): boolean {
    this.pruneTombstones();
    return this.tombstones.has(entityId);
  }

  async runSync(): Promise<{ pushed: number; pulled: number; errors: number }> {
    if (this.isRunning) {
      log.info("Sync already running, skipping");
      return { pushed: 0, pulled: 0, errors: 0 };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      log.info("Not authenticated, skipping sync");
      return { pushed: 0, pulled: 0, errors: 0 };
    }

    const enabled = await this.isEnabled();
    if (!enabled) {
      log.info("User is signed in but sync is disabled — auto-enabling");
      await chrome.storage.local.set({ [SYNC_ENABLED_KEY]: true });
    }

    if (!(await cryptoManager.hasKey())) {
      log.warn(
        "Cannot sync — no encryption key available. " +
          "User must sign in again to derive the key.",
      );
      this.lastError = "Encryption key missing — please sign in again";
      return { pushed: 0, pulled: 0, errors: 0 };
    }

    this.isRunning = true;
    this.lastError = null;

    try {
      log.info("Starting sync");

      const pushResult = await this.pushLocalChanges(user.id);
      const pullResult = await this.pullRemoteChanges(user.id);

      // 🚨 FIX: Auto-switch active profile to the pulled profile if it contains fields
      await this.ensureActiveProfileHasData();

      await chrome.storage.local.set({ [LAST_SYNC_KEY]: Date.now() });

      try {
        const purged = await syncQueue.purgeDeadEntries();
        if (purged > 0) {
          log.info(`Purged ${purged} dead sync entries`);
        }
      } catch (err) {
        log.warn("Failed to purge dead entries:", err);
      }

      log.info(
        `Sync complete — pushed ${pushResult.count}, pulled ${pullResult.count}, ` +
          `errors ${pushResult.errors + pullResult.errors}`,
      );

      this.broadcastSyncComplete();

      return {
        pushed: pushResult.count,
        pulled: pullResult.count,
        errors: pushResult.errors + pullResult.errors,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unknown sync error";
      this.lastError = msg;
      log.warn("Sync failed:", msg);
      return { pushed: 0, pulled: 0, errors: 1 };
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Helper: After pulling profiles from cloud, if the currently active profile
   * is empty but another pulled profile has stored fields, switch active profile
   * to the populated profile and broadcast the change to the UI.
   */
  private async ensureActiveProfileHasData(): Promise<void> {
    try {
      const profiles = await profileRepository.findAll();
      if (profiles.length === 0) return;

      const stored = await chrome.storage.local.get("activeProfileId");
      const currentActiveId = stored["activeProfileId"] as string | undefined;

      // Check if current active profile has fields
      if (currentActiveId) {
        const activeFields = await profileFieldRepository.findByProfile(
          currentActiveId as any,
        );
        if (activeFields.length > 0) {
          // Current active profile already has data — keep it!
          return;
        }
      }

      // Current profile is empty or invalid — look for a profile with fields
      for (const profile of profiles) {
        const fields = await profileFieldRepository.findByProfile(profile.id);
        if (fields.length > 0) {
          log.info(
            `Switching active profile to "${profile.name}" (${profile.id}) — found ${fields.length} pulled fields`,
          );
          await chrome.storage.local.set({ activeProfileId: profile.id });
          break;
        }
      }
    } catch (err) {
      log.warn("Failed to auto-switch active profile:", err);
    }
  }

  // ─── PUSH: local → cloud ────────────────────────────────────────────────

  private async pushLocalChanges(
    userId: string,
  ): Promise<{ count: number; errors: number }> {
    const entries = await syncQueue.list();
    if (entries.length === 0) return { count: 0, errors: 0 };

    log.info(`Pushing ${entries.length} queued operations`);

    let count = 0;
    let errors = 0;

    for (const entry of entries) {
      try {
        if (entry.entityType === "profile") {
          await this.pushProfile(
            entry.operation,
            entry.entityId,
            entry.payload,
            userId,
          );
        } else if (entry.entityType === "profile_field") {
          await this.pushProfileField(
            entry.operation,
            entry.entityId,
            entry.payload,
            userId,
          );
        }
        await syncQueue.markSuccess(entry.id);
        count += 1;
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Push failed";
        log.warn(`Push failed for ${entry.entityType}/${entry.entityId}:`, msg);
        await syncQueue.markFailure(entry.id, msg);
        errors += 1;
      }
    }

    return { count, errors };
  }

  private async pushProfile(
    op: "insert" | "update" | "delete",
    id: string,
    payload: Record<string, unknown>,
    userId: string,
  ): Promise<void> {
    if (op === "delete") {
      const { error } = await supabase
        .from("profiles")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes("not found") || msg.includes("no rows")) {
          return;
        }
        throw error;
      }
      return;
    }

    const record = {
      id,
      user_id: userId,
      name: String(payload.name ?? ""),
      description: payload.description ? String(payload.description) : null,
      is_default: Boolean(payload.isDefault ?? false),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("profiles").upsert(record);
    if (error) throw error;
  }

  private async pushProfileField(
    op: "insert" | "update" | "delete",
    id: string,
    payload: Record<string, unknown>,
    userId: string,
  ): Promise<void> {
    if (op === "delete") {
      // Delete is idempotent — if the row is already gone (e.g., deleted
      // from another device or never pushed), treat as success.
      const { error } = await supabase
        .from("profile_fields")
        .delete()
        .eq("id", id);

      if (error) {
        // Ignore "row not found" style errors — nothing to delete = success
        const msg = error.message.toLowerCase();
        if (msg.includes("not found") || msg.includes("no rows")) {
          return;
        }
        throw error;
      }
      return;
    }

    const plaintextValue = String(payload.value ?? "");
    const encryptedValue = await cryptoManager.encrypt(plaintextValue);

    const record = {
      id,
      profile_id: String(payload.profileId ?? ""),
      user_id: userId,
      canonical_field: String(payload.canonicalField ?? ""),
      label: payload.label ? String(payload.label) : null,
      encrypted_value: encryptedValue,
      value_hash: String(payload.valueHash ?? ""),
      is_preferred: Boolean(payload.isPreferred ?? false),
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("profile_fields").upsert(record);
    if (error) throw error;
  }

  // ─── PULL: cloud → local ────────────────────────────────────────────────

  private async pullRemoteChanges(
    _userId: string,
  ): Promise<{ count: number; errors: number }> {
    let count = 0;
    let errors = 0;
    let decryptionFailures = 0; // 🚨 NEW: track these separately

    // Profiles (unchanged — no encryption)
    const { data: cloudProfiles, error: profilesError } = await supabase
      .from("profiles")
      .select("*")
      .is("deleted_at", null);

    if (profilesError) {
      log.warn("Failed to pull profiles:", profilesError.message);
      errors += 1;
    } else {
      for (const cloudProfile of cloudProfiles ?? []) {
        if (this.isTombstoned(cloudProfile.id)) {
          log.info(`Skipping tombstoned profile ${cloudProfile.id}`);
          continue;
        }

        try {
          await profileRepository.upsertFromSync({
            id: cloudProfile.id,
            userId: cloudProfile.user_id,
            name: cloudProfile.name,
            description: cloudProfile.description,
            isDefault: cloudProfile.is_default,
            createdAt: new Date(cloudProfile.created_at).getTime(),
            updatedAt: new Date(cloudProfile.updated_at).getTime(),
          });
          count += 1;
        } catch (error) {
          log.warn(`Failed to upsert profile ${cloudProfile.id}:`, error);
          errors += 1;
        }
      }
    }

    // Profile fields (encrypted values)
    const { data: cloudFields, error: fieldsError } = await supabase
      .from("profile_fields")
      .select("*")
      .is("deleted_at", null);

    if (fieldsError) {
      log.warn("Failed to pull profile_fields:", fieldsError.message);
      errors += 1;
    } else {
      for (const cloudField of cloudFields ?? []) {
        if (this.isTombstoned(cloudField.id)) {
          log.info(`Skipping tombstoned field ${cloudField.id}`);
          continue;
        }

        try {
          let plaintextValue: string;
          if (cryptoManager.isEncrypted(cloudField.encrypted_value)) {
            try {
              plaintextValue = await cryptoManager.decrypt(
                cloudField.encrypted_value,
              );
            } catch {
              decryptionFailures += 1;
              continue;
            }
          } else {
            plaintextValue = cloudField.encrypted_value;
          }

          await profileFieldRepository.upsertFromSync({
            id: cloudField.id,
            profileId: cloudField.profile_id,
            userId: cloudField.user_id,
            canonicalField: cloudField.canonical_field,
            label: cloudField.label,
            value: plaintextValue,
            valueHash: cloudField.value_hash,
            isPreferred: cloudField.is_preferred,
            createdAt: new Date(cloudField.created_at).getTime(),
            updatedAt: new Date(cloudField.updated_at).getTime(),
          });
          count += 1;
        } catch (error) {
          log.warn(`Failed to upsert field ${cloudField.id}:`, error);
          errors += 1;
        }
      }

      // 🚨 NEW: Loudly warn if a lot of decryption failures happened.
      // This is a strong signal that the encryption key mismatches the
      // data — usually means the user needs to re-sign-in.
      if (decryptionFailures > 0) {
        const totalFields = (cloudFields ?? []).length;
        log.warn(
          `⚠️ Decryption failed for ${decryptionFailures}/${totalFields} fields. ` +
            `This usually means the encryption key doesn't match the stored data. ` +
            `User may need to sign in again with the correct password.`,
        );
        this.lastError =
          `Could not decrypt ${decryptionFailures} field(s). ` +
          `Try signing out and signing in again.`;
      }
    }

    return { count, errors };
  }

  private broadcastSyncComplete(): void {
    chrome.runtime
      .sendMessage({
        type: "SYNC_COMPLETE",
        payload: { timestamp: Date.now() },
      })
      .catch(() => {});

    chrome.tabs.query({}, (tabs) => {
      for (const tab of tabs) {
        if (tab.id === undefined) continue;
        if (tab.url && /^(chrome|about|edge):/.test(tab.url)) continue;
        chrome.tabs
          .sendMessage(tab.id, { type: "PROFILE_UPDATED", payload: {} })
          .catch(() => {});
      }
    });
  }
}

export const syncManager = new SyncManagerImpl();

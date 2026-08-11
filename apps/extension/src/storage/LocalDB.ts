/**
 * LocalDB
 *
 * A thin wrapper around IndexedDB that handles database opening,
 * version upgrades, and transaction convenience.
 *
 * SCHEMA VERSIONS:
 *   v1 — profiles, profile_fields
 *   v2 — field_aliases, field_corrections
 *   v3 — form_sessions
 */

import { createLogger } from "../shared/logger";

const log = createLogger("Storage");

// ─── Constants ───────────────────────────────────────────────────────────────

const DB_NAME = "formmemory_local";
const DB_VERSION = 4;

export const STORES = {
  profiles: "profiles",
  profileFields: "profile_fields",
  fieldAliases: "field_aliases",
  fieldCorrections: "field_corrections",
  formSessions: "form_sessions",
  syncQueue: 'sync_queue',
} as const;
export const STORE_SYNC_QUEUE = 'sync_queue';
export type StoreName = (typeof STORES)[keyof typeof STORES];

// ─── LocalDB ─────────────────────────────────────────────────────────────────

export class LocalDB {
  private db: IDBDatabase | null = null;
  private openPromise: Promise<IDBDatabase> | null = null;

  async open(): Promise<IDBDatabase> {
    if (this.db) return this.db;
    if (this.openPromise) return this.openPromise;

    this.openPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = (): void => {
        log.error("Failed to open IndexedDB:", request.error);
        reject(
          new Error(
            `Failed to open IndexedDB: ${request.error?.message ?? "unknown"}`,
          ),
        );
      };

      request.onupgradeneeded = (event): void => {
        const db = request.result;
        const oldVersion = event.oldVersion;

        log.info(
          `Upgrading IndexedDB from version ${oldVersion} to ${DB_VERSION}`,
        );

        this.applyMigrations(db, oldVersion);
      };

      request.onsuccess = (): void => {
        this.db = request.result;

        this.db.onclose = (): void => {
          log.warn("IndexedDB connection closed unexpectedly");
          this.db = null;
          this.openPromise = null;
        };

        this.db.onerror = (event): void => {
          log.error("IndexedDB error:", event);
        };

        resolve(this.db);
      };

      request.onblocked = (): void => {
        log.warn(
          "IndexedDB open blocked — another tab may hold an older version",
        );
      };
    });

    return this.openPromise;
  }

  async readTransaction(
    stores: StoreName | StoreName[],
  ): Promise<IDBTransaction> {
    const db = await this.open();
    return db.transaction(stores, "readonly");
  }

  async writeTransaction(
    stores: StoreName | StoreName[],
  ): Promise<IDBTransaction> {
    const db = await this.open();
    return db.transaction(stores, "readwrite");
  }

  async destroy(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.openPromise = null;
    }

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(DB_NAME);
      request.onsuccess = (): void => resolve();
      request.onerror = (): void => reject(request.error);
      request.onblocked = (): void => {
        log.warn("Database deletion blocked — some connections are still open");
      };
    });
  }

  // ─── Schema Migrations ────────────────────────────────────────────────

  private applyMigrations(db: IDBDatabase, oldVersion: number): void {
    if (oldVersion < 1) this.migrateToV1(db);
    if (oldVersion < 2) this.migrateToV2(db);
    if (oldVersion < 3) this.migrateToV3(db);

    if (oldVersion < 4) {
      if (!db.objectStoreNames.contains("sync_queue")) {
        db.createObjectStore("sync_queue", { keyPath: "id" });
        log.info("Created sync_queue object store (v4 migration)");
      }
    }
  }

  private migrateToV1(db: IDBDatabase): void {
    if (!db.objectStoreNames.contains(STORES.profiles)) {
      const profilesStore = db.createObjectStore(STORES.profiles, {
        keyPath: "id",
      });
      profilesStore.createIndex("userId", "userId", { unique: false });
    }

    if (!db.objectStoreNames.contains(STORES.profileFields)) {
      const fieldsStore = db.createObjectStore(STORES.profileFields, {
        keyPath: "id",
      });
      fieldsStore.createIndex("profileId", "profileId", { unique: false });
      fieldsStore.createIndex("canonicalField", "canonicalField", {
        unique: false,
      });
      fieldsStore.createIndex(
        "profile_canonical_hash",
        ["profileId", "canonicalField", "valueHash"],
        { unique: true },
      );
    }
  }

  private migrateToV2(db: IDBDatabase): void {
    if (!db.objectStoreNames.contains(STORES.fieldAliases)) {
      const aliasesStore = db.createObjectStore(STORES.fieldAliases, {
        keyPath: "id",
      });
      aliasesStore.createIndex("normalizedText", "normalizedText", {
        unique: false,
      });
      aliasesStore.createIndex("domain", "domain", { unique: false });
      aliasesStore.createIndex(
        "dedup",
        ["normalizedText", "canonicalField", "domain"],
        { unique: true },
      );
    }

    if (!db.objectStoreNames.contains(STORES.fieldCorrections)) {
      const correctionsStore = db.createObjectStore(STORES.fieldCorrections, {
        keyPath: "id",
      });
      correctionsStore.createIndex("normalizedText", "normalizedText", {
        unique: false,
      });
      correctionsStore.createIndex("domain", "domain", { unique: false });
      correctionsStore.createIndex(
        "label_domain",
        ["normalizedText", "domain"],
        { unique: true },
      );
    }
  }

  private migrateToV3(db: IDBDatabase): void {
    if (!db.objectStoreNames.contains(STORES.formSessions)) {
      const sessionsStore = db.createObjectStore(STORES.formSessions, {
        keyPath: "id",
      });
      // Look up sessions by domain — fast domain-scoped queries
      sessionsStore.createIndex("domain", "domain", { unique: false });
      // Look up by form fingerprint on a domain
      sessionsStore.createIndex(
        "domain_fingerprint",
        ["domain", "formIdentifier"],
        {
          unique: false,
        },
      );
      // Prune expired sessions efficiently
      sessionsStore.createIndex("expiresAt", "expiresAt", { unique: false });
    }
  }
}

export const localDB = new LocalDB();

// ─── Helper: Promisify IDBRequest ────────────────────────────────────────────

export function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = (): void => resolve(request.result);
    request.onerror = (): void => reject(request.error);
  });
}

export function promisifyTransaction(
  transaction: IDBTransaction,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = (): void => resolve();
    transaction.onerror = (): void => reject(transaction.error);
    transaction.onabort = (): void => reject(new Error("Transaction aborted"));
  });
}

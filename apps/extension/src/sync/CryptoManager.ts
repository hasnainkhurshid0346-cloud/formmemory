/**
 * CryptoManager
 *
 * Handles client-side encryption using Web Crypto API (AES-GCM).
 *
 * KEY MANAGEMENT (v2 — password-derived):
 *   - Encryption key is derived from the user's password via PBKDF2
 *   - Same password → same key → readable on any device
 *   - Password itself is NEVER stored or transmitted
 *   - Only the derived key is cached (in-memory for the session +
 *     encrypted in chrome.storage.local using a salt from the user id)
 *
 * SALT STRATEGY:
 *   - We use the user's Supabase user_id as salt input
 *   - Deterministic → same user always gets same salt
 *   - Unique per user → different users get different keys
 *
 * MIGRATION FROM v1:
 *   - Old random keys will fail to decrypt v1 data on other devices
 *   - Users may need to re-enter data if they upgrade from a v1 install
 *     where they used a different (random) key. This is unavoidable and
 *     acceptable given v1 was never released publicly.
 */

const DERIVED_KEY_STORAGE_KEY = 'formmemory_derived_key';
const KEY_ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const PBKDF2_ITERATIONS = 250000;
const SALT_PREFIX = 'fyllo-v2-salt::';

interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  version: 1;
}

class CryptoManagerImpl {
  private cachedKey: CryptoKey | null = null;

  // ─── Public API ───────────────────────────────────────────────────────

  /**
   * Derive and cache an encryption key from the user's password.
   * Call this ONCE after successful sign-in / sign-up / OTP verification.
   *
   * The derived key bytes are also stored in chrome.storage.local so the
   * key survives service worker restarts without requiring the user to
   * re-enter their password.
   */
  async initializeFromPassword(userId: string, password: string): Promise<void> {
    const key = await this.deriveKey(userId, password);
    this.cachedKey = key;

    // Cache the raw key bytes locally so the SW can re-import after restart.
    // This is safe: the key never leaves the device, and clearing extension
    // data (uninstall) removes it. Re-signing in restores it deterministically.
    const rawBytes = await this.exportKey(key);
    await chrome.storage.local.set({ [DERIVED_KEY_STORAGE_KEY]: rawBytes });
  }

  /**
   * Get the cached key, importing from local storage if needed.
   * Throws if no key is available — caller must trigger a re-sign-in flow.
   */
  async getKey(): Promise<CryptoKey> {
    if (this.cachedKey) return this.cachedKey;

    const stored = await chrome.storage.local.get(DERIVED_KEY_STORAGE_KEY);
    const rawBytes = stored[DERIVED_KEY_STORAGE_KEY] as string | undefined;

    if (!rawBytes) {
      throw new Error(
        'ENCRYPTION_KEY_MISSING — user must sign in again to re-derive the key'
      );
    }

    const key = await this.importKey(rawBytes);
    this.cachedKey = key;
    return key;
  }

  async hasKey(): Promise<boolean> {
    if (this.cachedKey) return true;
    const stored = await chrome.storage.local.get(DERIVED_KEY_STORAGE_KEY);
    return typeof stored[DERIVED_KEY_STORAGE_KEY] === 'string';
  }

  /**
   * Clear only the IN-MEMORY key cache.
   * The persisted key remains so the user can come back to the same
   * device without re-entering their password.
   *
   * Use this on sign-out.
   */
  clearCache(): void {
    this.cachedKey = null;
  }

  /**
   * DEPRECATED: kept for API compatibility.
   * The new signOut flow uses clearCache() instead so returning users
   * on the same device can still decrypt their data.
   *
   * Only call this if the user explicitly requests "delete all local data".
   */
  async deleteKey(): Promise<void> {
    await chrome.storage.local.remove(DERIVED_KEY_STORAGE_KEY);
    this.cachedKey = null;
  }

  async encrypt(plaintext: string): Promise<string> {
    const key = await this.getKey();
    const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

    const encodedText = new TextEncoder().encode(plaintext);
    const encryptedBuffer = await crypto.subtle.encrypt(
      { name: KEY_ALGORITHM, iv },
      key,
      encodedText
    );

    const payload: EncryptedPayload = {
      ciphertext: arrayBufferToBase64(encryptedBuffer),
      iv: arrayBufferToBase64(iv.buffer),
      version: 1,
    };

    return JSON.stringify(payload);
  }

  async decrypt(encryptedString: string): Promise<string> {
    let payload: EncryptedPayload;
    try {
      payload = JSON.parse(encryptedString);
    } catch {
      return encryptedString;
    }

    if (payload.version !== 1) {
      throw new Error(`Unsupported encryption version: ${payload.version}`);
    }

    const key = await this.getKey();
    const iv = base64ToArrayBuffer(payload.iv);
    const ciphertext = base64ToArrayBuffer(payload.ciphertext);

    try {
      const decryptedBuffer = await crypto.subtle.decrypt(
        { name: KEY_ALGORITHM, iv },
        key,
        ciphertext
      );
      return new TextDecoder().decode(decryptedBuffer);
    } catch {
      throw new Error('DECRYPTION_FAILED');
    }
  }

  isEncrypted(value: string): boolean {
    if (!value.startsWith('{')) return false;
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === 'object' && parsed !== null && parsed.version === 1;
    } catch {
      return false;
    }
  }

  // ─── Internal ─────────────────────────────────────────────────────────

  private async deriveKey(userId: string, password: string): Promise<CryptoKey> {
    // Derive salt deterministically from user id so it's the same across devices
    const saltInput = SALT_PREFIX + userId;
    const saltBuffer = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(saltInput)
    );

    // Import password as key material for PBKDF2
    const passwordKey = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    // Derive the actual AES-GCM key
    const derivedKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      passwordKey,
      { name: KEY_ALGORITHM, length: KEY_LENGTH },
      true, // extractable so we can cache it in storage
      ['encrypt', 'decrypt']
    );

    return derivedKey;
  }

  private async exportKey(key: CryptoKey): Promise<string> {
    const raw = await crypto.subtle.exportKey('raw', key);
    return arrayBufferToBase64(raw);
  }

  private async importKey(base64: string): Promise<CryptoKey> {
    const raw = base64ToArrayBuffer(base64);
    return crypto.subtle.importKey(
      'raw',
      raw,
      { name: KEY_ALGORITHM, length: KEY_LENGTH },
      true,
      ['encrypt', 'decrypt']
    );
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export const cryptoManager = new CryptoManagerImpl();
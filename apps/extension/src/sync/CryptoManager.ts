/**
 * CryptoManager
 *
 * Handles client-side encryption using Web Crypto API (AES-GCM).
 *
 * MVP KEY MANAGEMENT (simple):
 *   - Generate a random 256-bit key on first sync activation
 *   - Store in chrome.storage.local (device-scoped)
 *   - Same key encrypts + decrypts all this user's field values
 *
 * TRADE-OFF:
 *   - Different devices generate different keys
 *   - Data uploaded from device A can't be decrypted on device B (yet)
 *   - Future stage will add password-derived keys for multi-device support
 */

const KEY_STORAGE_KEY = 'formmemory_encryption_key';
const KEY_ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;

interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  version: 1;
}

class CryptoManagerImpl {
  private cachedKey: CryptoKey | null = null;

  async getOrCreateKey(): Promise<CryptoKey> {
    if (this.cachedKey) return this.cachedKey;

    const stored = await chrome.storage.local.get(KEY_STORAGE_KEY);
    const existingKeyBytes = stored[KEY_STORAGE_KEY] as string | undefined;

    if (existingKeyBytes) {
      const key = await this.importKey(existingKeyBytes);
      this.cachedKey = key;
      return key;
    }

    const newKey = await crypto.subtle.generateKey(
      { name: KEY_ALGORITHM, length: KEY_LENGTH },
      true,
      ['encrypt', 'decrypt']
    );

    const rawKeyBytes = await this.exportKey(newKey);
    await chrome.storage.local.set({ [KEY_STORAGE_KEY]: rawKeyBytes });

    this.cachedKey = newKey;
    return newKey;
  }

  async hasKey(): Promise<boolean> {
    const stored = await chrome.storage.local.get(KEY_STORAGE_KEY);
    return typeof stored[KEY_STORAGE_KEY] === 'string';
  }

  async deleteKey(): Promise<void> {
    await chrome.storage.local.remove(KEY_STORAGE_KEY);
    this.cachedKey = null;
  }

  async encrypt(plaintext: string): Promise<string> {
    const key = await this.getOrCreateKey();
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

    const key = await this.getOrCreateKey();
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
/**
 * Client-side encryption utilities using the Web Crypto API.
 *
 * Uses AES-256-GCM for encryption.
 * Uses PBKDF2 for password-based key derivation.
 * Uses the browser-native Web Crypto API — no third-party crypto libraries.
 */

// ─── Key Generation ───────────────────────────────────────────────────────────

export async function generateEncryptionKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── Key Export / Import ──────────────────────────────────────────────────────

export async function exportEncryptionKey(key: CryptoKey): Promise<string> {
  const jwk = await crypto.subtle.exportKey('jwk', key);
  return btoa(JSON.stringify(jwk));
}

export async function importEncryptionKey(exportedKey: string): Promise<CryptoKey> {
  const jwk = JSON.parse(atob(exportedKey)) as JsonWebKey;
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── Encrypt / Decrypt ────────────────────────────────────────────────────────

export async function encryptValue(plaintext: string, key: CryptoKey): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);

  // Explicitly typed as Uint8Array<ArrayBuffer> for Web Crypto API compatibility.
  // TypeScript 5.7+ distinguishes between Uint8Array<ArrayBuffer> and
  // Uint8Array<ArrayBufferLike>. The Web Crypto API requires the former.
  const iv: Uint8Array<ArrayBuffer> = crypto.getRandomValues(new Uint8Array(12));

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    data
  );

  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);

  return uint8ArrayToBase64(combined);
}

export async function decryptValue(encryptedValue: string, key: CryptoKey): Promise<string> {
  const combined = base64ToUint8Array(encryptedValue);
  const iv = combined.slice(0, 12);
  const ciphertext = combined.slice(12);

  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}

// ─── Password-Based Key Derivation ───────────────────────────────────────────

export async function deriveKeyFromPassword(
  password: string,
  // Uint8Array<ArrayBuffer> is required by the Web Crypto API.
  // Plain Uint8Array (which allows SharedArrayBuffer) is rejected
  // by crypto.subtle in TypeScript 5.7+ strict mode.
  salt: Uint8Array<ArrayBuffer>,
  iterations = 200_000
): Promise<CryptoKey> {
  const encoder = new TextEncoder();

  const passwordKeyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    passwordKeyMaterial,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export function generateSalt(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(16));
}

// ─── Internal Helpers ─────────────────────────────────────────────────────────

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
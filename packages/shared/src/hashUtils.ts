/**
 * Hashing utilities for value deduplication.
 *
 * WHAT: Functions to create non-reversible fingerprints of values.
 * WHY:  We need to check if a value already exists in storage
 *       without decrypting everything. A hash lets us compare values
 *       without seeing the values themselves.
 * HOW:  SHA-256 via the Web Crypto API (available in all modern browsers
 *       and in Chrome extension contexts).
 *
 * IMPORTANT: SHA-256 alone is NOT secure for passwords.
 * We use it only for DEDUPLICATION of non-sensitive field values.
 * Passwords are never stored by FormMemory at all.
 */

/**
 * Create a SHA-256 hash of a value.
 *
 * The output is a hex string like:
 * "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
 *
 * @param value  The value to hash
 * @param salt   Optional salt to prevent identical values from producing
 *               identical hashes. Use the user's ID as salt.
 */
export async function hashValue(value: string, salt = ''): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(salt + value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Create a short fingerprint for identifying form structures.
 *
 * Used to match a FormSession to the current form on the page.
 * The fingerprint captures the form's shape (field types and names)
 * without capturing any values.
 *
 * @param fields  Array of field descriptors: {type, name}[]
 */
export async function hashFormStructure(
  fields: Array<{ type: string; name: string | null }>
): Promise<string> {
  const fingerprint = fields
    .map((f) => `${f.type}:${f.name ?? ''}`)
    .sort()
    .join('|');

  const hash = await hashValue(fingerprint);
  // Return only the first 16 characters for a shorter identifier
  return hash.slice(0, 16);
}
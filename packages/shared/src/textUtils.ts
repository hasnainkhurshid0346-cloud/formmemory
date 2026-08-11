/**
 * Text utilities for field classification.
 *
 * These functions are used extensively in the Field Intelligence Engine
 * to normalize and compare field labels and names.
 *
 * WHAT: Functions to normalize, compare, and score text similarity.
 * WHY:  Field labels are inconsistent across websites. "Academic Institution",
 *       "academic institution", "ACADEMIC INSTITUTION", and "Academic-Institution"
 *       should all match the same pattern.
 * HOW:  Normalization removes case, punctuation, and extra whitespace.
 *       Similarity scoring uses character-level comparison.
 */

/**
 * Normalize a text string for comparison.
 *
 * Transforms:
 *   "Academic Institution" → "academic institution"
 *   "FIRST_NAME"           → "first name"
 *   "  email-address  "    → "email address"
 *   "emailAddress"         → "email address" (camelCase splitting)
 */
export function normalizeText(text: string): string {
  return text
    // Split camelCase: "emailAddress" → "email Address"
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    // Split numbers from letters: "field1" → "field 1"
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    // Replace underscores, hyphens, slashes with spaces
    .replace(/[_\-\/\\]/g, ' ')
    // Remove all other punctuation
    .replace(/[^\w\s]/g, ' ')
    // Lowercase
    .toLowerCase()
    // Collapse multiple spaces
    .replace(/\s+/g, ' ')
    // Trim
    .trim();
}

/**
 * Calculate the similarity between two normalized strings.
 *
 * Returns a score from 0.0 (completely different) to 1.0 (identical).
 *
 * Uses the Dice coefficient, which measures the overlap of
 * bigrams (pairs of consecutive characters).
 *
 * WHY DICE COEFFICIENT:
 * It handles partial matches well and is computationally cheap.
 * It's commonly used for natural language fuzzy matching.
 *
 * Example:
 *   similarity("email", "email") → 1.0
 *   similarity("email", "emal")  → 0.75 (typo)
 *   similarity("email", "phone") → 0.0
 */
export function calculateSimilarity(a: string, b: string): number {
  if (a === b) return 1.0;
  if (a.length === 0 || b.length === 0) return 0.0;
  if (a.length === 1 || b.length === 1) {
    return a === b ? 1.0 : 0.0;
  }

  const aBigrams = getBigrams(a);
  const bBigrams = getBigrams(b);

  let intersection = 0;
  const bBigramsCopy = [...bBigrams];

  for (const bigram of aBigrams) {
    const index = bBigramsCopy.indexOf(bigram);
    if (index !== -1) {
      intersection++;
      bBigramsCopy.splice(index, 1);
    }
  }

  return (2.0 * intersection) / (aBigrams.length + bBigrams.length);
}

/**
 * Get all consecutive character pairs (bigrams) from a string.
 * Used internally by calculateSimilarity.
 *
 * Example: "email" → ["em", "ma", "ai", "il"]
 */
function getBigrams(text: string): string[] {
  const bigrams: string[] = [];
  for (let i = 0; i < text.length - 1; i++) {
    bigrams.push(text.slice(i, i + 2));
  }
  return bigrams;
}

/**
 * Check if text contains any of the given terms.
 * Case-insensitive, uses normalized text.
 *
 * Used for quick "does this label mention email?" checks
 * before computing expensive similarity scores.
 */
export function containsAnyTerm(text: string, terms: string[]): boolean {
  const normalized = normalizeText(text);
  return terms.some((term) => normalized.includes(normalizeText(term)));
}

/**
 * Find the best matching term from a list.
 * Returns the best match and its similarity score.
 *
 * Used by the Field Intelligence Engine to find which canonical
 * field a label most closely resembles.
 */
export function findBestMatch(
  query: string,
  candidates: string[]
): { match: string; score: number } | null {
  if (candidates.length === 0) return null;

  const normalizedQuery = normalizeText(query);
  let bestMatch = '';
  let bestScore = 0;

  for (const candidate of candidates) {
    const score = calculateSimilarity(normalizedQuery, normalizeText(candidate));
    if (score > bestScore) {
      bestScore = score;
      bestMatch = candidate;
    }
  }

  if (bestScore === 0) return null;

  return { match: bestMatch, score: bestScore };
}

/**
 * Extract meaningful words from a text string.
 * Removes common stop words that don't add classification value.
 *
 * Example:
 *   "What is your preferred email address?" → ["preferred", "email", "address"]
 */
export function extractKeywords(text: string): string[] {
  const stopWords = new Set([
    'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been',
    'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
    'could', 'should', 'may', 'might', 'can', 'shall',
    'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'your', 'our', 'their', 'my', 'his', 'her', 'its',
    'what', 'where', 'when', 'who', 'which', 'how',
    'please', 'enter', 'input', 'provide', 'type',
    'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
  ]);

  return normalizeText(text)
    .split(' ')
    .filter((word) => word.length > 1 && !stopWords.has(word));
}
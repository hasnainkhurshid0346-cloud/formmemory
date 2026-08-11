/**
 * BlockedDomains
 *
 * WHAT: A curated list of domain patterns where FormMemory refuses to
 *       operate by default. Financial, payment, and highly regulated sites.
 * WHY:  Even if a field on these sites looks safe, the context is one
 *       we do not want to interact with. Being extra cautious here is
 *       the right default.
 * HOW:  Exact hostname match OR suffix match (so subdomains inherit).
 *
 * USER OVERRIDES:
 * In Stage 25 (Domain Permissions), users will be able to add their own
 * blocked domains or explicitly allow domains in this list. Those user
 * overrides will layer on top of this built-in list.
 *
 * MAINTENANCE:
 * When adding a new pattern, prefer the smallest matching form.
 * For example use "paypal.com" (which matches all subdomains) rather
 * than listing every subdomain individually.
 */

// ─── Blocklist ───────────────────────────────────────────────────────────────

/**
 * Domains where FormMemory disables autofill and learning by default.
 * Match rule: hostname equals or ends with ".<domain>".
 *
 * For example "chase.com" matches "chase.com" and "secure.chase.com"
 * but does not match "chasechase.com" or "notchase.com".
 */
const BLOCKED_DOMAIN_SUFFIXES: readonly string[] = [
  // ── Payment processors ──
  'stripe.com',
  'checkout.stripe.com',
  'paypal.com',
  'braintreepayments.com',
  'squareup.com',
  'adyen.com',
  'authorize.net',

  // ── Major banks (US) ──
  'chase.com',
  'bankofamerica.com',
  'wellsfargo.com',
  'citi.com',
  'usbank.com',
  'capitalone.com',
  'discover.com',
  'americanexpress.com',

  // ── Major banks (International) ──
  'hsbc.com',
  'barclays.co.uk',
  'lloydsbank.com',
  'santander.com',
  'deutsche-bank.com',

  // ── Cryptocurrency ──
  'coinbase.com',
  'kraken.com',
  'binance.com',
  'gemini.com',

  // ── Tax and government financial ──
  'irs.gov',
  'gov.uk',

  // ── Health insurance and medical portals ──
  // These are more restrictive — many legitimate personal fields exist
  // but medical data is high-stakes. Users can override in Stage 25.
  'mychart.com',
  'kaiserpermanente.org',
];

// ─── Detection ───────────────────────────────────────────────────────────────

/**
 * Check whether a hostname is on the blocklist.
 *
 * Handles subdomains via suffix matching. For "chase.com" in the list:
 *   "chase.com"          → matches
 *   "www.chase.com"      → matches
 *   "secure.chase.com"   → matches
 *   "chasechase.com"     → does NOT match (would need "chase.com" boundary)
 *   "notchase.com"       → does NOT match
 */
export function isBlockedDomain(hostname: string | null | undefined): boolean {
  if (!hostname) return false;

  const normalized = hostname.toLowerCase().trim();
  if (!normalized) return false;

  for (const blocked of BLOCKED_DOMAIN_SUFFIXES) {
    if (normalized === blocked) return true;
    // Check for real subdomain match — must end with ".<blocked>"
    if (normalized.endsWith('.' + blocked)) return true;
  }

  return false;
}

/**
 * Get the specific blocked pattern that matched a hostname.
 * Useful for audit logs so we know why a domain was blocked.
 */
export function getBlockedDomainReason(hostname: string | null | undefined): string | null {
  if (!hostname) return null;

  const normalized = hostname.toLowerCase().trim();
  if (!normalized) return null;

  for (const blocked of BLOCKED_DOMAIN_SUFFIXES) {
    if (normalized === blocked || normalized.endsWith('.' + blocked)) {
      return blocked;
    }
  }

  return null;
}
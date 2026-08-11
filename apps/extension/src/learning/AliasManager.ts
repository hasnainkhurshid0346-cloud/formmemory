/**
 * AliasManager
 *
 * Coordinates automatic alias creation from learning events.
 *
 * All aliases are persisted via the background service worker so they
 * live in the extension's IndexedDB (not the webpage's). We send a
 * RECORD_LEARNED_ALIAS message and let the background worker handle it.
 */

import { lookupBuiltinAlias, normalizeForAliasMatch } from '../detection/taxonomy';
import type { CanonicalFieldType } from '@formmemory/types';
import { createLogger } from '../shared/logger';

const log = createLogger('Learning');

export class AliasManager {
  async maybeRecordAlias(params: {
    label: string | null;
    canonicalField: CanonicalFieldType;
  }): Promise<void> {
    const { label, canonicalField } = params;
    if (!label) return;

    const normalized = normalizeForAliasMatch(label);
    if (normalized.length < 3) return;

    // Skip if built-in taxonomy already handles this label
    const builtinMatch = lookupBuiltinAlias(label);
    if (builtinMatch && builtinMatch.canonicalField === canonicalField) {
      return;
    }

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'RECORD_LEARNED_ALIAS',
        payload: { label, canonicalField },
      });

      const typed = response as { success: boolean; error?: string };
      if (typed.success) {
        log.info(`Recorded learned alias: "${label}" → ${canonicalField}`);
      } else {
        log.warn(`Alias not recorded: ${typed.error}`);
      }
    } catch (error) {
      log.warn('Failed to record alias:', error);
    }
  }
}

export const aliasManager = new AliasManager();
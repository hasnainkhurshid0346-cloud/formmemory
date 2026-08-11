/**
 * StorageManager
 *
 * WHAT: High-level coordinator over ProfileRepository + ProfileFieldRepository.
 * WHY:  Some operations span multiple entities — creating the default profile,
 *       loading a full UserProfile with all its fields, deleting a profile
 *       and cascading to its fields.
 * HOW:  Uses the repositories to compose operations.
 */

import type { UUID, UserProfile } from '@formmemory/types';
import { createLogger } from '../shared/logger';
import { profileFieldRepository } from './ProfileFieldRepository';
import { profileRepository, type StoredProfile } from './ProfileRepository';

const log = createLogger('Storage');

// ─── Manager ─────────────────────────────────────────────────────────────────

export class StorageManager {
  /**
   * Ensure a default "Personal" profile exists.
   * Called on extension install and on every startup.
   *
   * Returns the default profile (existing or newly created).
   */
  async ensureDefaultProfile(): Promise<StoredProfile> {
    const existing = await profileRepository.findDefault();
    if (existing) return existing;

    log.info('Creating default Personal profile');

    return profileRepository.create({
      name: 'Personal',
      description: 'Your default profile for everyday forms.',
      isDefault: true,
    });
  }

  /**
   * Load a UserProfile with all its fields populated.
   */
  async loadFullProfile(profileId: UUID): Promise<UserProfile | null> {
    const stored = await profileRepository.findById(profileId);
    if (!stored) return null;

    const storedFields = await profileFieldRepository.findByProfile(profileId);
    const fields = storedFields.map((f) => profileFieldRepository.toProfileField(f));

    return profileRepository.toUserProfile(stored, fields);
  }

  /**
   * List all profiles with their fields loaded.
   */
  async loadAllProfiles(): Promise<UserProfile[]> {
    const stored = await profileRepository.findAll();
    const results: UserProfile[] = [];

    for (const profile of stored) {
      const storedFields = await profileFieldRepository.findByProfile(profile.id);
      const fields = storedFields.map((f) => profileFieldRepository.toProfileField(f));
      results.push(profileRepository.toUserProfile(profile, fields));
    }

    return results;
  }

  /**
   * Delete a profile and all its fields.
   * Uses hard-delete for the fields, soft-delete for the profile
   * (so recovery is possible from the audit log later).
   */
  async deleteProfile(profileId: UUID): Promise<void> {
    log.info(`Deleting profile ${profileId} and all its fields`);
    await profileFieldRepository.deleteAllForProfile(profileId);
    await profileRepository.softDelete(profileId);
  }

  /**
   * Get storage statistics for the popup / dashboard.
   */
  async getStats(): Promise<{
    profileCount: number;
    fieldCount: number;
  }> {
    const profiles = await profileRepository.findAll();
    let fieldCount = 0;
    for (const profile of profiles) {
      const fields = await profileFieldRepository.findByProfile(profile.id);
      fieldCount += fields.length;
    }

    return {
      profileCount: profiles.length,
      fieldCount,
    };
  }
}

// ─── Singleton ───────────────────────────────────────────────────────────────

export const storageManager = new StorageManager();
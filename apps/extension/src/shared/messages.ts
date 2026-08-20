/**
 * Typed Message Contracts
 *
 * Every message that flows between extension contexts is defined here.
 */

import type {
  AutofillDecision,
  CanonicalFieldType,
  FieldAlias,
  FieldClassification,
  FieldCorrection,
  FieldDescriptor,
  ProfileField,
  UserPreferences,
  UserProfile,
  UUID,
} from '@formmemory/types';
import type { FillSummary } from '../autofill/AutofillEngine';

// ─── Message Types ────────────────────────────────────────────────────────────

export type MessageType =
  | 'PING'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'CONTENT_SCRIPT_READY'
  | 'FIELDS_DETECTED'
  | 'FIELDS_CLEARED'
  | 'GET_DETECTED_FIELDS'
  // Profile management
  | 'GET_PROFILES'
  | 'GET_ACTIVE_PROFILE'
  | 'SET_ACTIVE_PROFILE'
  | 'CREATE_PROFILE_FIELD'
  | 'UPDATE_PROFILE_FIELD'
  | 'DELETE_PROFILE_FIELD'
  // Broadcasts
  | 'PROFILE_UPDATED'
  | 'LEARNED_DATA_UPDATED'
  | 'SETTINGS_UPDATED'
  // Autofill
  | 'FILL_FORM_REQUEST'
  | 'FILL_FORM_RESULT'
  // Learning
  | 'SAVE_LEARNED_VALUE'
  | 'RECORD_LEARNED_ALIAS'
  // Corrections
  | 'GET_LEARNED_DATA'
  | 'CORRECT_FIELD_CLASSIFICATION'
  // Recovery
  | 'RECOVERY_SAVE_SNAPSHOT'
  | 'RECOVERY_GET_SESSION'
  | 'RECOVERY_MARK_RESTORED'
  | 'RECOVERY_MARK_DISCARDED'
  // ── Auth ──
| 'AUTH_STATUS_REQUEST'
| 'AUTH_SIGN_UP'
| 'AUTH_SIGN_IN'
| 'AUTH_SIGN_OUT'
| 'AUTH_RESET_PASSWORD'
| 'AUTH_STATE_CHANGED'
| 'AUTH_RESEND_VERIFICATION'

| 'SYNC_TRIGGER'
| 'SYNC_STATUS'
| 'SYNC_SET_ENABLED'
| 'SYNC_COMPLETE'

| 'AUTH_VERIFY_OTP'
| 'AUTH_RESEND_OTP'

| 'AI_CLASSIFY_FIELDS'
| 'AI_MATCH_OPTIONS'
  ;

// ─── Payloads ────────────────────────────────────────────────────────────────

export interface PingResponse {
  alive: boolean;
  version: string;
  timestamp: number;
}

export interface ContentScriptReadyPayload {
  url: string;
  domain: string;
  timestamp: number;
}

export interface FieldsDetectedPayload {
  url: string;
  domain: string;
  fields: FieldDescriptor[];
  classifications: FieldClassification[];
  decisions: AutofillDecision[];
  detectedAt: number;
}

export interface GetDetectedFieldsPayload {
  tabId: number;
}

export interface DetectedFieldsResponse {
  fields: FieldDescriptor[];
  classifications: FieldClassification[];
  decisions: AutofillDecision[];
  domain: string;
  detectedAt: number | null;
}

export interface GetProfilesResponse {
  profiles: UserProfile[];
  activeProfileId: UUID | null;
}

export interface GetActiveProfileResponse {
  profile: UserProfile | null;
}

export interface SetActiveProfilePayload {
  profileId: UUID;
}

export interface CreateProfileFieldPayload {
  profileId: UUID;
  canonicalField: CanonicalFieldType;
  value: string;
  label?: string | null;
  isPreferred?: boolean;
}

export interface CreateProfileFieldResponse {
  field: ProfileField;
}

export interface UpdateProfileFieldPayload {
  fieldId: UUID;
  value?: string;
  label?: string | null;
  isPreferred?: boolean;
}

export interface DeleteProfileFieldPayload {
  fieldId: UUID;
}

export interface ProfileUpdatedPayload {
  profileId: UUID;
  changeType: 'create' | 'update' | 'delete' | 'activate';
  timestamp: number;
}

export interface FillFormRequestPayload {
  mode: 'all' | 'autofill_only';
  tabId: number;
}

export interface FillFormResultPayload {
  tabId: number;
  summary: FillSummary;
}

export interface SaveLearnedValuePayload {
  canonicalField: CanonicalFieldType;
  value: string;
  label: string | null;
}

export interface RecordLearnedAliasPayload {
  label: string;
  canonicalField: CanonicalFieldType;
}

export interface GetLearnedDataResponse {
  corrections: FieldCorrection[];
  aliases: FieldAlias[];
}

export interface CorrectFieldClassificationPayload {
  domain: string;
  label: string;
  originalClassification: CanonicalFieldType | 'UNKNOWN';
  correctedField: CanonicalFieldType;
}

export interface LearnedDataUpdatedPayload {
  timestamp: number;
}

// ─── Recovery Payloads ───────────────────────────────────────────────────────

export interface RecoverySaveSnapshotPayload {
  domain: string;
  url: string;
  formIdentifier: string;
  fields: Array<{
    selector: string;
    canonicalField: CanonicalFieldType | null;
    value: string;
  }>;
}

export interface RecoveryGetSessionPayload {
  domain: string;
  formIdentifier: string;
}

export interface RecoveryGetSessionResponse {
  sessionId: UUID;
  fields: Array<{ selector: string; value: string }>;
  savedAt: number;
}

export interface RecoveryMarkPayload {
  sessionId: UUID;
}

// ─── Settings Payloads ───────────────────────────────────────────────────────

/**
 * A partial update of user preferences. Any omitted keys keep their current value.
 */
export type UpdateSettingsPayload = Partial<UserPreferences>;

export interface SettingsUpdatedPayload {
  settings: UserPreferences;
  timestamp: number;
}

// ─── Envelope ────────────────────────────────────────────────────────────────
// ─── Auth Payloads ──────────────────────────────────────────────────────────

export type AuthStatus =
  | 'signed_out'
  | 'email_unverified'
  | 'signed_in';

export interface AuthUser {
  id: string;
  email: string;
  emailConfirmed: boolean;
}

export interface AuthStatusResponse {
  status: AuthStatus;
  user: AuthUser | null;
}

export interface AuthSignUpPayload {
  email: string;
  password: string;
}

export interface AuthSignUpResponse {
  status: AuthStatus;
  user: AuthUser | null;
  requiresEmailVerification: boolean;
}

export interface AuthSignInPayload {
  email: string;
  password: string;
}

export interface AuthResetPasswordPayload {
  email: string;
}

export interface AuthResendVerificationPayload {
  email: string;
}

export interface AuthStateChangedPayload {
  status: AuthStatus;
  user: AuthUser | null;
  timestamp: number;
}

export interface ExtensionMessage<T = unknown> {
  type: MessageType;
  payload?: T;
  requestId?: string;
}

export interface ExtensionResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export function createMessage<T>(type: MessageType, payload?: T): ExtensionMessage<T> {
  return { type, payload };
}

export interface AuthVerifyOtpPayload {
  email: string;
  token: string;  // the 6-digit code
}

export interface AuthResendOtpPayload {
  email: string;
}

export interface AuthVerifyOtpResponse {
  status: AuthStatus;
  user: AuthUser | null;
}
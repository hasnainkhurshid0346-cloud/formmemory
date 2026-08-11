-- =============================================================================
-- FormMemory Initial Database Schema
-- =============================================================================
--
-- Migration:  20250115000000_initial_schema
-- Purpose:    Create all core tables for FormMemory.
--
-- This migration creates 11 tables:
--   1.  profiles                   — user profile containers
--   2.  profile_fields             — actual field values (encrypted later)
--   3.  field_aliases              — learned label → canonical mappings
--   4.  field_corrections          — explicit user overrides per domain
--   5.  form_sessions              — form recovery snapshots
--   6.  form_field_snapshots       — individual field values in a session
--   7.  domain_permissions         — allow/ask/block per domain
--   8.  user_preferences           — user settings (mirror of chrome.storage)
--   9.  devices                    — registered devices for sync
--   10. sync_records               — sync operation history
--   11. audit_logs                 — security-relevant events
--
-- All user-owned tables reference auth.users(id) so we can filter per user
-- when we add RLS policies in the next migration.
--
-- No RLS policies are defined here. That's the next migration (Stage 20).
-- Without RLS, this schema is INSECURE for real users. Do not connect
-- production users to this schema until RLS is applied.
-- =============================================================================


-- =============================================================================
-- EXTENSIONS
-- =============================================================================

-- uuid-ossp provides uuid_generate_v4() for generating UUIDs.
-- Supabase projects have this available; we enable it explicitly for clarity.
create extension if not exists "uuid-ossp";


-- =============================================================================
-- 1. PROFILES
-- =============================================================================
-- A user can have multiple profiles (Personal, Work, University, etc.).
-- Each profile is a named container for a set of ProfileFields.
-- The default profile is created automatically on first sign-in.
-- =============================================================================

create table public.profiles (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  description   text,
  is_default    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz  -- soft delete
);

-- Fast lookups of all profiles for a user
create index idx_profiles_user_id
  on public.profiles(user_id);

-- Fast filtering of active (non-deleted) profiles
create index idx_profiles_deleted_at
  on public.profiles(deleted_at)
  where deleted_at is null;

comment on table public.profiles is
  'Named containers for a user''s ProfileFields. One user can have multiple profiles.';


-- =============================================================================
-- 2. PROFILE FIELDS
-- =============================================================================
-- The actual field values (email address, name, university, etc.).
-- Each field belongs to exactly one profile.
-- Values will be encrypted client-side before insert (Stage 27).
-- Currently stored as plaintext in encrypted_value column — will migrate.
-- =============================================================================

create table public.profile_fields (
  id               uuid primary key default uuid_generate_v4(),
  profile_id       uuid not null references public.profiles(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  canonical_field  text not null,               -- e.g., 'EMAIL', 'UNIVERSITY'
  label            text,                        -- optional user-friendly label
  encrypted_value  text not null,               -- client-encrypted starting Stage 27
  value_hash       text not null,               -- SHA-256 for dedup without decrypting
  is_preferred     boolean not null default false,
  metadata         jsonb default '{}'::jsonb,   -- flexible extra data
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz,                 -- soft delete

  -- Prevent duplicate values within the same profile+field combination
  constraint unique_field_value_per_profile
    unique (profile_id, canonical_field, value_hash)
);

create index idx_profile_fields_profile_id on public.profile_fields(profile_id);
create index idx_profile_fields_user_id    on public.profile_fields(user_id);
create index idx_profile_fields_canonical  on public.profile_fields(canonical_field);
create index idx_profile_fields_deleted_at
  on public.profile_fields(deleted_at)
  where deleted_at is null;

comment on table public.profile_fields is
  'Actual field values (email, name, etc.). Values encrypted client-side.';


-- =============================================================================
-- 3. FIELD ALIASES
-- =============================================================================
-- Learned mappings from label text to canonical field type.
-- Example: "Academic Institution" → UNIVERSITY
-- Created automatically by the Learning Engine when a user saves a value
-- for a label FormMemory did not previously recognize.
-- =============================================================================

create table public.field_aliases (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  alias_text       text not null,          -- original label as seen on the page
  normalized_text  text not null,          -- lowercased + normalized for matching
  canonical_field  text not null,          -- e.g., 'UNIVERSITY'
  confidence       real not null default 1.0,
  source           text not null,          -- 'learned' | 'user' | 'builtin'
  domain           text,                   -- optional: domain where learned
  usage_count      integer not null default 1,
  created_at       timestamptz not null default now(),
  last_used_at     timestamptz not null default now(),

  constraint valid_confidence
    check (confidence >= 0.0 and confidence <= 1.0),
  constraint valid_source
    check (source in ('learned', 'user', 'builtin')),
  constraint unique_alias_per_user
    unique (user_id, normalized_text)
);

create index idx_field_aliases_user_id     on public.field_aliases(user_id);
create index idx_field_aliases_normalized  on public.field_aliases(normalized_text);
create index idx_field_aliases_canonical   on public.field_aliases(canonical_field);

comment on table public.field_aliases is
  'Learned label-to-canonical mappings. Grows as the user uses FormMemory.';


-- =============================================================================
-- 4. FIELD CORRECTIONS
-- =============================================================================
-- Explicit user overrides. When the user clicks "Correct" in the popup
-- and reassigns a field's classification, we store it here.
-- Corrections are domain-scoped: "ID Number" on university.edu → STUDENT_ID
-- may differ from "ID Number" on gov.uk → NATIONAL_ID.
-- =============================================================================

create table public.field_corrections (
  id                       uuid primary key default uuid_generate_v4(),
  user_id                  uuid not null references auth.users(id) on delete cascade,
  original_alias           text not null,     -- the label as displayed
  original_classification  text not null,     -- what FormMemory guessed
  corrected_field          text not null,     -- what the user said it should be
  domain                   text,              -- domain-scoped (null = global)
  created_at               timestamptz not null default now(),

  -- One correction per (user, alias, domain). Upsert on duplicate.
  constraint unique_correction_per_user_domain
    unique (user_id, original_alias, domain)
);

create index idx_field_corrections_user_id on public.field_corrections(user_id);
create index idx_field_corrections_domain  on public.field_corrections(domain);

comment on table public.field_corrections is
  'Explicit user overrides of FormMemory''s classifications. Highest priority signal.';


-- =============================================================================
-- 5. FORM SESSIONS
-- =============================================================================
-- Snapshots of forms the user was filling. Used to restore data
-- after crashes, reloads, or navigation.
-- Sessions expire automatically (default: 24 hours).
-- =============================================================================

create table public.form_sessions (
  id               uuid primary key default uuid_generate_v4(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  domain           text not null,
  url              text not null,
  form_identifier  text not null,     -- hash of form structure
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  expires_at       timestamptz not null,
  is_restored      boolean not null default false,
  is_discarded     boolean not null default false
);

create index idx_form_sessions_user_id    on public.form_sessions(user_id);
create index idx_form_sessions_domain     on public.form_sessions(domain);
create index idx_form_sessions_expires    on public.form_sessions(expires_at);
create index idx_form_sessions_identifier
  on public.form_sessions(user_id, domain, form_identifier)
  where is_restored = false and is_discarded = false;

comment on table public.form_sessions is
  'Temporary snapshots of forms the user was filling. Auto-expire after 24h.';


-- =============================================================================
-- 6. FORM FIELD SNAPSHOTS
-- =============================================================================
-- Individual field values within a form session.
-- Values are encrypted client-side (starting Stage 27).
-- Sensitive fields (passwords, CVV, OTP) are never stored here —
-- the Safety Engine gates every write.
-- =============================================================================

create table public.form_field_snapshots (
  id                  uuid primary key default uuid_generate_v4(),
  session_id          uuid not null references public.form_sessions(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  selector            text not null,             -- CSS selector to find the field
  canonical_field     text,                       -- may be null if unclassified
  encrypted_value     text not null,             -- client-encrypted
  is_safe_to_restore  boolean not null default true,
  created_at          timestamptz not null default now()
);

create index idx_snapshots_session_id on public.form_field_snapshots(session_id);
create index idx_snapshots_user_id    on public.form_field_snapshots(user_id);

comment on table public.form_field_snapshots is
  'Individual field values captured for form recovery. Sensitive fields excluded.';


-- =============================================================================
-- 7. DOMAIN PERMISSIONS
-- =============================================================================
-- User-configured allow/ask/block permissions per domain.
-- Example: paypal.com → block, gmail.com → allow, unknown.com → ask.
-- =============================================================================

create table public.domain_permissions (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  domain      text not null,
  permission  text not null default 'ask',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint unique_domain_per_user
    unique (user_id, domain),
  constraint valid_permission
    check (permission in ('allow', 'ask', 'block'))
);

create index idx_domain_permissions_user_id on public.domain_permissions(user_id);
create index idx_domain_permissions_domain  on public.domain_permissions(domain);

comment on table public.domain_permissions is
  'User-configured per-domain permissions. Overrides built-in blocklist.';


-- =============================================================================
-- 8. USER PREFERENCES
-- =============================================================================
-- One row per user. Mirrors the settings stored in chrome.storage.local.
-- Synced across devices for consistent user experience.
-- =============================================================================

create table public.user_preferences (
  id                         uuid primary key default uuid_generate_v4(),
  user_id                    uuid not null references auth.users(id) on delete cascade unique,
  autofill_mode              text not null default 'suggest',
  learning_enabled           boolean not null default true,
  form_recovery_enabled      boolean not null default true,
  recovery_expiration_hours  integer not null default 24,
  sync_enabled               boolean not null default false,
  safe_mode                  boolean not null default false,
  ai_enabled                 boolean not null default false,
  debug_mode                 boolean not null default false,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),

  constraint valid_autofill_mode
    check (autofill_mode in ('manual', 'suggest', 'smart')),
  constraint valid_expiration
    check (recovery_expiration_hours between 1 and 168)
);

comment on table public.user_preferences is
  'User settings. One row per user. Mirrors chrome.storage.local settings.';


-- =============================================================================
-- 9. DEVICES
-- =============================================================================
-- Registered devices for sync. Users can view and revoke devices from
-- the dashboard. Revoked devices cannot sync anymore.
-- =============================================================================

create table public.devices (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  device_name         text not null,         -- e.g., "Alice's MacBook Pro"
  browser             text not null,          -- e.g., "Chrome 120 on macOS 14"
  device_fingerprint  text not null,          -- stable random ID per install
  is_revoked          boolean not null default false,
  last_active_at      timestamptz not null default now(),
  last_synced_at      timestamptz,
  created_at          timestamptz not null default now(),
  revoked_at          timestamptz,

  -- One device per fingerprint per user
  constraint unique_device_per_user
    unique (user_id, device_fingerprint)
);

create index idx_devices_user_id on public.devices(user_id);

comment on table public.devices is
  'Registered devices. Users can revoke from dashboard to stop sync.';


-- =============================================================================
-- 10. SYNC RECORDS
-- =============================================================================
-- Log of sync operations. Used to compute delta syncs and detect
-- conflicts between devices.
-- =============================================================================

create table public.sync_records (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  device_id     uuid references public.devices(id) on delete set null,
  entity_type   text not null,        -- e.g., 'profile_field', 'field_alias'
  entity_id     uuid not null,        -- the id of the entity being synced
  operation     text not null,        -- 'INSERT' | 'UPDATE' | 'DELETE'
  sync_version  bigint not null,      -- monotonic version number per user
  synced_at     timestamptz not null default now(),

  constraint valid_operation
    check (operation in ('INSERT', 'UPDATE', 'DELETE'))
);

create index idx_sync_records_user_id on public.sync_records(user_id);
create index idx_sync_records_version on public.sync_records(user_id, sync_version);
create index idx_sync_records_entity  on public.sync_records(entity_type, entity_id);

comment on table public.sync_records is
  'Log of sync operations. Used for delta sync and conflict detection.';


-- =============================================================================
-- 11. AUDIT LOGS
-- =============================================================================
-- Security-relevant events. Metadata only — NEVER stores raw field values.
-- Only Edge Functions (with service role) can insert here.
-- Users can view their own logs but cannot modify or delete them.
-- =============================================================================

create table public.audit_logs (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references auth.users(id) on delete set null,
  action      text not null,               -- e.g., 'LOGIN', 'PROFILE_CREATED'
  metadata    jsonb default '{}'::jsonb,   -- structured event data (no sensitive values)
  ip_address  text,
  user_agent  text,
  created_at  timestamptz not null default now()
);

create index idx_audit_logs_user_id  on public.audit_logs(user_id);
create index idx_audit_logs_action   on public.audit_logs(action);
create index idx_audit_logs_created  on public.audit_logs(created_at desc);

comment on table public.audit_logs is
  'Security event log. Metadata only — never stores raw values. Read-only for users.';


-- =============================================================================
-- SANITY CHECK
-- =============================================================================
-- Run this at the end to verify all tables were created.
-- If this shows 11, you're good.
-- =============================================================================

do $$
declare
  table_count int;
begin
  select count(*) into table_count
  from information_schema.tables
  where table_schema = 'public'
    and table_type = 'BASE TABLE'
    and table_name in (
      'profiles',
      'profile_fields',
      'field_aliases',
      'field_corrections',
      'form_sessions',
      'form_field_snapshots',
      'domain_permissions',
      'user_preferences',
      'devices',
      'sync_records',
      'audit_logs'
    );

  if table_count != 11 then
    raise exception 'Expected 11 tables, found %', table_count;
  end if;

  raise notice 'Success: all 11 FormMemory tables created.';
end $$;
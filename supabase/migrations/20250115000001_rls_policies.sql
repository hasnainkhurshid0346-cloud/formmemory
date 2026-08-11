-- =============================================================================
-- FormMemory Row Level Security Policies
-- =============================================================================
--
-- Migration:  20250115000001_rls_policies
-- Purpose:    Enable RLS on all tables and define per-user access policies.
--
-- This migration:
--   1. Enables RLS on all 11 tables
--   2. Creates SELECT/INSERT/UPDATE/DELETE policies for each user-owned table
--   3. Restricts audit_logs to read-only for users
--
-- After this migration, the database is safe to expose to end users
-- via the anon key. Each user can only see and modify their own rows.
--
-- IMPORTANT: These policies rely on auth.uid() returning the current user's
-- UUID from the request JWT. When the extension makes requests using the
-- authenticated Supabase client, this value is set automatically.
--
-- For unauthenticated requests, auth.uid() returns NULL and all policies
-- with the pattern (auth.uid() = user_id) evaluate to false — nothing is
-- returned. This is the desired behavior.
-- =============================================================================


-- =============================================================================
-- ENABLE RLS ON ALL TABLES
-- =============================================================================

alter table public.profiles              enable row level security;
alter table public.profile_fields        enable row level security;
alter table public.field_aliases         enable row level security;
alter table public.field_corrections     enable row level security;
alter table public.form_sessions         enable row level security;
alter table public.form_field_snapshots  enable row level security;
alter table public.domain_permissions    enable row level security;
alter table public.user_preferences      enable row level security;
alter table public.devices               enable row level security;
alter table public.sync_records          enable row level security;
alter table public.audit_logs            enable row level security;


-- =============================================================================
-- 1. PROFILES
-- =============================================================================

create policy "Users can view their own profiles"
  on public.profiles
  for select
  using (auth.uid() = user_id and deleted_at is null);

create policy "Users can create their own profiles"
  on public.profiles
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own profiles"
  on public.profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own profiles"
  on public.profiles
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 2. PROFILE FIELDS
-- =============================================================================

create policy "Users can view their own profile fields"
  on public.profile_fields
  for select
  using (auth.uid() = user_id and deleted_at is null);

create policy "Users can create their own profile fields"
  on public.profile_fields
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own profile fields"
  on public.profile_fields
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own profile fields"
  on public.profile_fields
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 3. FIELD ALIASES
-- =============================================================================

create policy "Users can view their own field aliases"
  on public.field_aliases
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own field aliases"
  on public.field_aliases
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own field aliases"
  on public.field_aliases
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own field aliases"
  on public.field_aliases
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 4. FIELD CORRECTIONS
-- =============================================================================

create policy "Users can view their own field corrections"
  on public.field_corrections
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own field corrections"
  on public.field_corrections
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own field corrections"
  on public.field_corrections
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own field corrections"
  on public.field_corrections
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 5. FORM SESSIONS
-- =============================================================================

create policy "Users can view their own form sessions"
  on public.form_sessions
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own form sessions"
  on public.form_sessions
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own form sessions"
  on public.form_sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own form sessions"
  on public.form_sessions
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 6. FORM FIELD SNAPSHOTS
-- =============================================================================

create policy "Users can view their own form field snapshots"
  on public.form_field_snapshots
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own form field snapshots"
  on public.form_field_snapshots
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own form field snapshots"
  on public.form_field_snapshots
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own form field snapshots"
  on public.form_field_snapshots
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 7. DOMAIN PERMISSIONS
-- =============================================================================

create policy "Users can view their own domain permissions"
  on public.domain_permissions
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own domain permissions"
  on public.domain_permissions
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own domain permissions"
  on public.domain_permissions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own domain permissions"
  on public.domain_permissions
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 8. USER PREFERENCES
-- =============================================================================

create policy "Users can view their own preferences"
  on public.user_preferences
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own preferences"
  on public.user_preferences
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own preferences"
  on public.user_preferences
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Note: we intentionally do NOT allow users to delete their preferences.
-- The row is always present (created on signup) and represents "current settings".
-- Account deletion (Stage 66) cascades from auth.users.


-- =============================================================================
-- 9. DEVICES
-- =============================================================================

create policy "Users can view their own devices"
  on public.devices
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own devices"
  on public.devices
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own devices"
  on public.devices
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own devices"
  on public.devices
  for delete
  using (auth.uid() = user_id);


-- =============================================================================
-- 10. SYNC RECORDS
-- =============================================================================

create policy "Users can view their own sync records"
  on public.sync_records
  for select
  using (auth.uid() = user_id);

create policy "Users can create their own sync records"
  on public.sync_records
  for insert
  with check (auth.uid() = user_id);

-- Sync records are append-only from the user's perspective.
-- No UPDATE or DELETE policies — the sync history is immutable.


-- =============================================================================
-- 11. AUDIT LOGS
-- =============================================================================
-- Special case: users can only READ their own audit logs.
-- They cannot INSERT, UPDATE, or DELETE.
-- Only Edge Functions (using service_role) can write to this table.
-- =============================================================================

create policy "Users can view their own audit logs"
  on public.audit_logs
  for select
  using (auth.uid() = user_id);

-- No INSERT policy — users cannot create audit entries directly.
-- No UPDATE policy — audit history is immutable.
-- No DELETE policy — audit history cannot be tampered with.


-- =============================================================================
-- SANITY CHECK
-- =============================================================================
-- Verify RLS is enabled on all expected tables.
-- =============================================================================

do $$
declare
  rls_disabled_count int;
  policy_count int;
begin
  -- Count tables that should have RLS enabled but don't
  select count(*) into rls_disabled_count
  from pg_tables t
  where t.schemaname = 'public'
    and t.tablename in (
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
    )
    and not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where c.relname = t.tablename
        and n.nspname = t.schemaname
        and c.relrowsecurity = true
    );

  if rls_disabled_count > 0 then
    raise exception 'RLS is not enabled on % expected tables', rls_disabled_count;
  end if;

  -- Count policies on our tables
  select count(*) into policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename in (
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

  raise notice 'Success: RLS enabled on all 11 tables with % policies defined.', policy_count;
end $$;
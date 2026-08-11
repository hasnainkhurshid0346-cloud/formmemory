-- =============================================================================
-- FormMemory Auth Triggers
-- =============================================================================
--
-- Migration:  20250115000002_auth_triggers
-- Purpose:    Auto-create user_preferences and default profile on signup.
--
-- When Supabase creates a new row in auth.users (a new signup),
-- this trigger runs and creates:
--   1. A row in user_preferences with default settings
--   2. A row in profiles named "Personal" marked as default
--
-- This ensures every user starts with a working setup — no
-- "user exists but has no profile" edge cases in the application.
--
-- The trigger runs with SECURITY DEFINER, meaning it executes with the
-- privileges of the function's owner (postgres role), not the user who
-- caused the trigger. This is required because auth.users lives in the
-- auth schema, which regular users cannot write to.
-- =============================================================================


-- =============================================================================
-- FUNCTION: handle_new_user
-- =============================================================================
-- Called by the trigger below whenever a new user is created.
-- Creates default user_preferences and a default Personal profile.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Create default user_preferences row for the new user
  insert into public.user_preferences (
    user_id,
    autofill_mode,
    learning_enabled,
    form_recovery_enabled,
    recovery_expiration_hours,
    sync_enabled,
    safe_mode,
    ai_enabled,
    debug_mode
  ) values (
    new.id,
    'suggest',      -- default autofill mode
    true,           -- learning enabled by default
    true,           -- form recovery enabled by default
    24,             -- 24-hour recovery expiration
    false,          -- sync opt-in
    false,          -- safe mode opt-in
    false,          -- AI opt-in
    false           -- debug opt-in
  );

  -- Create a default "Personal" profile
  insert into public.profiles (
    user_id,
    name,
    description,
    is_default
  ) values (
    new.id,
    'Personal',
    'Your default profile — automatically created on signup.',
    true
  );

  return new;
end;
$$;

comment on function public.handle_new_user is
  'Automatically creates default preferences and Personal profile for new users.';


-- =============================================================================
-- TRIGGER: on_auth_user_created
-- =============================================================================
-- Fires when Supabase Auth creates a new user in auth.users.
-- =============================================================================

-- Drop the trigger first if it exists (safe to re-run this migration)
drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();


-- =============================================================================
-- SANITY CHECK
-- =============================================================================

do $$
declare
  trigger_exists boolean;
begin
  select exists (
    select 1 from pg_trigger
    where tgname = 'on_auth_user_created'
  ) into trigger_exists;

  if not trigger_exists then
    raise exception 'Trigger on_auth_user_created was not created';
  end if;

  raise notice 'Success: auth trigger installed.';
end $$;
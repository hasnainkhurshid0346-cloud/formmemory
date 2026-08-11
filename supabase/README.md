
## Applying Migrations

FormMemory uses hosted Supabase (cloud). Migrations are applied via the
Supabase Dashboard SQL Editor.

### To apply a new migration:

1. Open your project: https://supabase.com/dashboard
2. Click **SQL Editor** in the left sidebar
3. Click **+ New query**
4. Copy the entire contents of the migration file
5. Paste into the editor
6. Click **Run** (or press Ctrl+Enter)
7. Verify success — no red errors, `NOTICE: Success` message at the bottom

### To verify tables exist:

1. Click **Table Editor** in the left sidebar
2. You should see 11 tables under the `public` schema

## Migration Naming Convention

`YYYYMMDDHHMMSS_short_description.sql`

Example: `20250115000000_initial_schema.sql`

The timestamp ensures migrations apply in the correct order.

## Rules

- **Never edit an applied migration.** Create a new migration that alters
  the schema instead.
- **Never commit real secrets.** All credentials belong in `.env.local`
  (which is gitignored).
- **Test migrations locally first** if you have Supabase CLI installed.
  Otherwise, apply via the Dashboard and verify carefully.
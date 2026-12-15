# HIRAIYA – Connecting & Deploying to Supabase

This guide documents how to connect this local-first repository to a local Supabase CLI stack or a live Supabase project when you are ready.

---

## 1. Configure Environment Variables

1. Copy `.env.example` to `.env.local`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
2. Populate `.env.local` with your Supabase project credentials from **Project Settings → API Keys**:
   - `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL (`https://<project-ref>.supabase.co`).
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — Your Supabase publishable key (`sb_publishable_...`).
   - `SUPABASE_SECRET_KEY` — Server-only secret key (`sb_secret_...`, used strictly inside `src/lib/supabase/admin.ts` for Admin user provisioning and Auth ban sync). **Never expose this variable to the browser or commit `.env.local`.**
   - `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` locally, or your production Vercel URL.

---

## 2. Apply Versioned Migrations

Migrations live under `supabase/migrations/` in sequential order:
1. `202612150001_initial_schema.sql` — Private schema, enums, 8 tables, constraints, indexes, and role grants.
2. `202612150002_triggers_and_functions.sql` — `updated_at`, `handle_new_user`, `completed_at`, milestone integrity, automatic project/milestone progress calculation, and privilege escalation guards.
3. `202612150003_rls_policies.sql` — Private RLS helper functions and Row Level Security policies across all exposed tables.

### Option A: Using Supabase CLI (Recommended)
```bash
# Link to your remote project
supabase link --project-ref <your-project-ref>

# Push all migrations to the linked project
supabase db push
```

### Option B: Local Supabase Development (Docker)
```bash
supabase start
supabase db reset   # Applies all migrations + supabase/seed.sql
```

### Option C: Supabase Dashboard SQL Editor
Run the three migration files in numerical order (`0001` → `0002` → `0003`) inside **SQL Editor**.

---

## 3. Seed Data vs. Production Bootstrap

- **Development / Staging Only:** Run `supabase/seed.sql` to populate 5 demo accounts (`admin@hiraiya.local`, `pm@hiraiya.local`, `lead@hiraiya.local`, `dev@hiraiya.local`, `design@hiraiya.local`; password: `HiraiyaDev!2026`), 3 projects, milestones, tasks, and activity logs.
- **Production:** Do **NOT** run `supabase/seed.sql`. Instead:
  1. Disable public email self-signup in **Authentication → Providers → Email** (internal platform).
  2. Create the initial Admin user in **Authentication → Users**, setting `app_metadata` to:
     ```json
     { "role": "admin", "department": "management" }
     ```
  3. The `trg_auth_users_create_profile` trigger automatically creates the corresponding `public.profiles` row with `role = 'admin'`.

---

## 4. Post-Deployment Security Verification

After applying migrations to a live Supabase project:
1. Run **Database → Advisors** (or `supabase db advisors` / MCP `get_advisors`) and verify zero RLS or exposed-function security warnings.
2. Confirm `anon` cannot read any `public` tables via REST API.
3. Confirm `member` accounts can only view assigned projects and cannot mark tasks `Completed` or escalate `profiles.role`.
4. Regenerate live TypeScript types if the schema evolves:
   ```bash
   supabase gen types typescript --linked > src/types/database.ts
   ```

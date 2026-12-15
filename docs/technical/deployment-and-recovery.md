# HIRAIYA – Production Deployment, Security & Recovery Runbook

> **Status:** Deployment Preparation Complete — Awaiting Authorized HIRAIYA Operator Execution.
> Never run `supabase db reset` or `supabase/seed.sql` against a production database.

---

## 1. Supabase Production Setup

### 1.1 Create & Harden the Production Project
1. Create a dedicated production Supabase project in the HIRAIYA organization (region closest to Philippines, e.g., Singapore `ap-southeast-1`).
2. Under **Authentication → Providers → Email**:
   - **Disable** public user sign-ups ("Allow new users to sign up" = OFF) since this is an internal company system provisioned by Administrators.
   - Enable email confirmation and strong password minimums (≥10 characters).
3. Under **Authentication → URL Configuration**:
   - **Site URL:** `https://<your-production-domain>`
   - **Redirect URLs:** Add `https://<your-production-domain>/api/auth/callback` (and staging/preview domain if applicable).
4. Under **Database → Backups**:
   - Verify daily automated backups are enabled (and enable Point-in-Time Recovery / PITR on Pro plans for sub-minute recovery).

### 1.2 Apply Versioned Migrations Safely
1. Review pending migrations before pushing:
   ```bash
   npx supabase link --project-ref <prod-project-ref>
   npx supabase migration list
   npx supabase db push --dry-run
   ```
2. Apply migrations (this applies `0001`, `0002`, `0003` in order and **does NOT** run `seed.sql`):
   ```bash
   npx supabase db push
   ```
3. Verify RLS & security advisors immediately after migration:
   ```bash
   npx supabase db advisors
   ```
   Confirm **0 security or RLS issues**.

### 1.3 Bootstrap the Initial Production Administrator
1. In **Supabase Dashboard → Authentication → Users → Add User**, create the initial HIRAIYA Administrator account with a strong password.
2. Set the user's **App Metadata** (`raw_app_meta_data`) to:
   ```json
   { "role": "admin", "department": "management" }
   ```
3. Verify in **Table Editor → `public.profiles`** that `trg_auth_users_create_profile` created the row with `role = 'admin'` and `is_active = true`. (If created before setting `app_metadata`, update `profiles.role = 'admin'` via SQL Editor as `postgres`.)

---

## 2. Vercel Production & Preview Setup

1. Import the GitHub repository into Vercel (Framework Preset: **Next.js**; Build Command: `npm run build`; Node.js: `20.x`).
2. Configure Environment Variables in **Vercel → Project Settings → Environment Variables** (use **separate** Supabase projects for Preview vs. Production):
   - `NEXT_PUBLIC_SUPABASE_URL` (Production & Preview)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Production & Preview, `sb_publishable_...`)
   - `SUPABASE_SECRET_KEY` (Production & Preview — **Server-only**, `sb_secret_...`, never `NEXT_PUBLIC_`)
   - `NEXT_PUBLIC_APP_URL` (Production: `https://<prod-domain>`; Preview: staging URL)
3. Enable **Vercel Deployment Protection** on Preview deployments so unauthenticated external users cannot access preview builds.

---

## 3. Production Security Hardening (CSP & Rate Limiting)

### Content Security Policy (CSP) Promotion
- `next.config.ts` currently ships **`Content-Security-Policy-Report-Only`** so initial production rollout cannot break authentication or assets.
- **After initial smoke testing:**
  1. Inspect browser DevTools Console on all routes (`/login`, `/`, `/projects`, `/tasks`, `/deadlines`, `/team`, `/activity`, `/notifications`, `/analytics`) for any CSP violation reports.
  2. Narrow `connect-src` from `https://*.supabase.co` to your exact production host (`https://<prod-project-ref>.supabase.co`).
  3. Rename the header key in `next.config.ts` from `Content-Security-Policy-Report-Only` to `Content-Security-Policy`.

### Rate Limiting
- **Authentication:** Supabase Auth enforces built-in rate limits on `/auth/v1/token` and password recovery endpoints (review under **Authentication → Rate Limits**).
- **CSV Report Exports (`/api/reports/export`):** Protected by server-side session auth + PostgreSQL RLS + `Cache-Control: no-store`. For high-traffic production hardening, configure a **Vercel WAF Rate Limiting Rule** on path prefix `/api/reports/export` (e.g., 30 requests / minute per IP).

---

## 4. Database Backup, Rollback & Recovery Procedures

### Handling a Failed Migration
- Migrations run transactionally per file. If a future migration fails midway, PostgreSQL rolls back that file automatically.
- **Never** edit or delete already-applied migration files (`0001`–`0003`). Create a new forward corrective migration (`npx supabase migration new <fix_name>`) and test it locally with `npx supabase db reset --yes` + `npm run test:db` before pushing.

### Manual Logical Backup & Restore
```bash
# Create a timestamped schema + data backup before major releases
pg_dump --format=custom --no-owner --no-acl "$PROD_DB_URL" -f "hiraiya_backup_$(date +%Y%m%d_%H%M).dump"

# Restore to a staging/recovery database (NEVER overwrite live production without snapshot)
pg_restore --clean --if-exists --no-owner --no-acl -d "$RECOVERY_DB_URL" hiraiya_backup_YYYYMMDD_HHMM.dump
```

### Recovering from Accidental Data Loss
1. Use **Supabase Dashboard → Database → Backups** (or PITR) to restore to a new staging branch/timestamp prior to the incident.
2. Extract only the affected rows (`projects`, `milestones`, `tasks`) and re-insert into production, preserving immutable `activity_logs`.
3. Trigger progress recalculation if needed by updating affected task rows or invoking `private.recalculate_project_progress(project_id)` as `postgres`.

---

## 5. Post-Deployment Production Smoke-Test Checklist

Execute this checklist after deploying to production (do not mark production live until every item passes):

- [ ] Application loads at `https://<prod-domain>` with HTTPS and redirects unauthenticated users to `/login`.
- [ ] Official HIRAIYA SVGs render crisply on both Deep Slate (`/login`, sidebar) and Warm Cream surfaces.
- [ ] Admin signs in, provisions a test Project Manager, Team Leader, and Member, and signs out cleanly.
- [ ] Project Manager registers a project, assigns the Team Leader and Member, and creates a milestone.
- [ ] Team Leader creates a task assigned to Member; Member sees it on `/tasks` and `/notifications` and moves it `To Do` → `In Progress` → `Review` (confirm Member cannot select `Completed`).
- [ ] Team Leader approves `Review` → `Completed` and confirms project & milestone `progress_percentage` recalculate automatically.
- [ ] Member cannot access an unassigned project via direct URL (`/projects/<other-id>` returns branded 404).
- [ ] Analytics (`/analytics`) and CSV exports (`/api/reports/export?type=projects`) download accurately for authorized roles and return `401` when unauthenticated.
- [ ] Admin deactivates a test account; confirm their existing session is immediately signed out and redirected to `/login?error=account_inactive`.
- [ ] Zero 5xx errors in Vercel logs and zero console errors across desktop and mobile viewports.

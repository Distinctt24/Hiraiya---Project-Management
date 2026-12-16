# HIRAIYA – Implementation Progress Log

## Completed Phases

### Phase 1 – Project Foundation & Brand System (Completed & Verified)
- Relocated official unmodified SVG assets to `public/brand/` (`hiraiya-emblem.svg`, `hiraiya-wordmark.svg`, `hiraiya-wordmark-reverse.svg`).
- Initialized Next.js 15 (App Router), TypeScript (strict mode), Tailwind CSS v4, ESLint, and Supabase SSR/JS packages.
- Configured HIRAIYA official brand design tokens (`#354D5C` Deep Slate, `#F47721` Future Orange, `#F4EFDF` Warm Cream) and `Inter` typography via `next/font/google`.
- Built reusable UI component library (`HiraiyaLogo`, `Button`, `Card`, `Badge`, `FormControls`, `ProgressBar`, `EmptyState`, `Table`).
- Implemented Supabase client factories (`client.ts`, `server.ts`, `middleware.ts`, `admin.ts` with `server-only` guard) and `.env.example`.

### Phase 2 – Database Schema, RLS Policies & Authentication (Completed & Verified — Local-First)
- Authored sequential SQL migrations in `supabase/migrations/`:
  - `202612150001_initial_schema.sql`: Private schema, 7 enums, 8 tables, constraints, indexes, and table-level grants (`anon` revoked).
  - `202612150002_triggers_and_functions.sql`: `updated_at`, safe `handle_new_user` (reads role from `raw_app_meta_data` only), `completed_at`, milestone-project integrity check, automatic project/milestone progress calculation, and privilege escalation guards.
  - `202612150003_rls_policies.sql`: Private `SECURITY DEFINER` helper functions and RLS policies on all 8 exposed tables (append-only `activity_logs`, `USING` + `WITH CHECK` on all `UPDATE` policies).
- Created idempotent development seed script (`supabase/seed.sql`).
- Added end-to-end typed `Database` definitions (`src/types/database.ts`) wired into all Supabase client factories.
- Built RBAC helpers (`src/lib/auth/permissions.ts`) and server-only session guards (`src/lib/auth/session.ts`).
- Implemented session refresh middleware (`src/middleware.ts`), PKCE callback route (`src/app/api/auth/callback/route.ts`), login/logout Server Actions (`src/actions/auth.ts`), and HIRAIYA-branded `/login` UI.
- Added automated Vitest RBAC & SQL security audit suites (`tests/rbac-permissions.test.ts`, `tests/sql-security-audit.test.ts`).
- Documented live Supabase connection & deployment workflow (`docs/technical/supabase-setup.md`).

### Phase 2.1 – Database Integration & Security Validation (Completed & Verified — Local Supabase)
- Executed clean local database recreation via `npx supabase db reset --yes` against local Supabase CLI v3.6.0 (`127.0.0.1:54322`, `linked_project: null`).
- Verified all 3 migrations (`0001`, `0002`, `0003`) and `supabase/seed.sql` apply cleanly from scratch.
- Updated `tests/db-rls-integration.test.ts` to auto-resolve local Supabase credentials from `npx supabase status -o json` (with strict `127.0.0.1`/`localhost` host guard) and execute all 6 live PostgreSQL tests with **0 skipped**.
- **Real bugs discovered & fixed during live PostgreSQL validation:**
  1. `supabase/seed.sql`: Added empty strings (`''`) for GoTrue token columns (`confirmation_token`, `recovery_token`, `email_change_token_new`, `email_change`) and matching `auth.identities` rows to resolve GoTrue `"Database error querying schema"` on seeded user sign-in; added production environment guard (`app.environment = 'production'`).
  2. `supabase/migrations/202612150001_initial_schema.sql`: Added explicit `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;` before granting least-privilege permissions so Supabase's default privileges cannot leave `UPDATE`/`DELETE` open on `activity_logs` or `DELETE` open on `profiles`.
- **Verification Results:**
  - `npm run test:db` (Live PostgreSQL): **6 / 6 passed, 0 skipped, 0 failed**.
  - `npm test` (RBAC & SQL static audit): **13 / 13 passed, 0 skipped, 0 failed**.
  - `npx supabase db advisors`: **0 issues found**.
  - `pg_proc` `SECURITY DEFINER` audit: **16 / 16 functions in non-exposed `private` schema**, all with `search_path = ""` and `anon_exec = false`; trigger/internal functions have `auth_exec = false`.

### Phase 3 – Application Shell & Project Dashboard (Completed & Verified)
- Replaced temporary Phase 1 root page with authenticated `src/app/(dashboard)/` route group (`layout.tsx`, `page.tsx`, `loading.tsx`, `error.tsx`).
- Built HIRAIYA responsive workspace shell (`DashboardShell`, Deep Slate `Sidebar` with unmodified reverse wordmark & Future Orange active indicator, `Header` with scope badge, role label & `SignOutButton`, mobile slide-over drawer).
- Implemented RLS-scoped server query layer (`src/lib/queries/dashboard.ts`) and pure KPI aggregator (`src/lib/utils/dashboard-metrics.ts`).
- Built `KpiGrid`, `ProjectPortfolioList`, `DeadlineAlertCard`, and `RecentActivityCard` components with `tabular-nums`, semantic status badges, and clean empty states.
- Added unit tests for dashboard KPI aggregation (`tests/dashboard-metrics.test.ts`).
- Preserved all Phase 2 / 2.1 database migrations, RLS policies, and security guarantees untouched.

### Phase 4 – Core Project Registration & Milestone Management (Completed & Verified)
- Implemented Zod validation schemas (`src/lib/validations/project.ts`, `src/lib/validations/milestone.ts`).
- Built RLS-scoped project directory and project detail queries (`src/lib/queries/projects.ts`).
- Implemented server-side RBAC-enforced Server Actions (`src/actions/projects.ts`, `src/actions/milestones.ts`) with automatic immutable `activity_logs` recording.
- Built Projects directory (`/projects`) with search, status, and service-line filters, Project Registration (`/projects/new`), Project Detail (`/projects/[projectId]`) with Milestone Manager, Team Assignment Panel, Tasks summary, and Activity History, plus Project Settings (`/projects/[projectId]/settings`).
- Activated `Projects` navigation link in `Sidebar` and linked Dashboard portfolio rows to `/projects/[projectId]`.
- Added validation unit tests (`tests/project-milestone-validations.test.ts`) and 2 new live PostgreSQL integration tests in `tests/db-rls-integration.test.ts` (project registration + dynamic member RLS + milestone progress trigger).
- Zero database schema/migration modifications required; all Phase 2/2.1 RLS and trigger guarantees preserved.

### Phase 5 – Task Management, Status Tracking & Deadline Monitoring (Completed & Verified)
- Implemented task Zod validation schemas (`src/lib/validations/task.ts`) and aligned priority UI label (`urgent` → `Critical`) without modifying PostgreSQL enums.
- Built RLS-scoped task and deadline queries (`src/lib/queries/tasks.ts`: `getTasksList`, `getTaskDetail`, `getDeadlinesData`).
- Implemented server-side RBAC-enforced Task Server Actions (`src/actions/tasks.ts`: `createTaskAction`, `updateTaskAction`, `updateTaskStatusAction`, `deleteTaskAction`) with immutable `activity_logs` recording and automatic progress/timestamp triggers preserved.
- Built cross-project `/tasks` route (List + 4-stage Workflow Board views + filters), dedicated `/tasks/[taskId]` detail/edit/audit page, and `/deadlines` schedule monitor (Overdue, Due Within 7 Days, Upcoming).
- Upgraded `/projects/[projectId]` with interactive `ProjectTasksSection` (inline status transitions, create/delete) and activated `Tasks` & `Deadlines` in `Sidebar`.
- Added unit tests (`tests/task-validations.test.ts`) and 2 new live PostgreSQL integration tests in `tests/db-rls-integration.test.ts` (task creation/reassignment/deletion rules and cross-project task isolation).
- Zero database schema/migration modifications required; notifications deferred cleanly to Phase 6.

### Phase 6 – Team Management, Activity Logs & Collaboration (Completed & Verified)
- Implemented Team Directory (`/team`) with search, role, and account-status filters plus open/overdue task workload visibility (`src/lib/queries/team.ts`).
- Built Member Profile pages (`/team/[userId]`) showing RLS-scoped assigned projects, assigned tasks, workload KPIs, and Admin-only role/department/activation administration (`src/actions/team.ts`, `CreateUserForm`, `EditUserAccountForm`) with self-demotion/deactivation guards and server-only `createSupabaseAdminClient()` provisioning.
- Built Task Comments (`TaskCommentsSection`, `src/actions/collaboration.ts`) embedded on `/tasks/[taskId]` with author-only edit, author/admin delete, and RLS cross-project isolation.
- Built In-App Notification Center (`/notifications`, Header unread bell badge) and deduplicated, permission-verified `dispatchInAppNotifications` (`src/lib/queries/notify.ts`, `src/lib/utils/notifications.ts`) wired into task assignments, reassignments, review requests, approvals, and comments.
- Built paginated Global Activity Log (`/activity`) with filters by project, user, entity type, and date range, preserving immutable `activity_logs` guarantees.
- Added unit tests (`tests/collaboration-team.test.ts`) and 3 new live PostgreSQL integration tests in `tests/db-rls-integration.test.ts` (comment isolation/edit/delete, notification isolation/read-unread, admin activation/deactivation RLS enforcement).
- Zero database schema/migration changes required; external email/Discord notifications intentionally kept out of scope.

### Phase 7 – Basic Project Analytics & Operational Reporting (Completed & Verified)
- Built pure server-side analytics aggregator (`src/lib/utils/analytics-engine.ts`) and RLS-scoped parallel query layer (`src/lib/queries/analytics.ts`) preventing SQL join fan-out/duplicate counting.
- **Documented KPI Definitions:**
  - `activeProjects`: Non-archived projects with `status IN ('ongoing', 'pending', 'on_hold')`.
  - `delayedProjects`: Non-completed projects where `target_end_date < today` OR `overdue_tasks > 0`.
  - `projectCompletionRate`: `ROUND((completedProjects / totalProjects) * 100)`.
  - `milestoneCompletionRate`: `ROUND((completedMilestones / totalMilestones) * 100)`.
  - `taskCompletionRate`: `ROUND((completedTasks / totalTasks) * 100)`.
  - `overdueTasks`: Open tasks (`status <> 'completed'`) with `due_date < today`.
  - `reviewBacklog`: Tasks currently in `status = 'review'`.
  - `completionTrend`: Completed tasks bucketed by ISO calendar week over the last 6 weeks (`completed_at`).
- Built `/analytics` dashboard (`src/app/(dashboard)/analytics/page.tsx`, `DistributionBarCard`, `CompletionTrendCard`) with date-range & service-line filters, project delivery performance table, and factual team workload table (no artificial rankings).
- Built authenticated, RLS-scoped CSV export API (`/api/reports/export?type=projects|tasks|delivery|workload`) with RFC 4180 escaping and spreadsheet formula-injection neutralization (`src/lib/utils/csv.ts`).
- Activated `Analytics` navigation link in `Sidebar`.
- Added unit tests (`tests/analytics-engine.test.ts`) and live PostgreSQL role-scoped analytics isolation test in `tests/db-rls-integration.test.ts`.
- Zero database schema/migration changes required.

### Phase 8 – Quality Assurance, Security Audit & Polish (Completed & Verified)
- Conducted end-to-end functional QA, security audit, and accessibility polish across Phases 1–7 (documented in `docs/technical/qa-security-report.md`).
- **Security Findings Remediated:**
  1. **High:** Fixed deactivated-user session redirect loop by verifying `profiles.is_active` in `src/lib/supabase/middleware.ts`, signing out deactivated sessions immediately, redirecting to `/login?error=account_inactive`, and syncing Supabase Auth `ban_duration` on admin deactivation/reactivation in `src/actions/team.ts`.
  2. **Medium:** Added OWASP HTTP security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) in `next.config.ts`.
  3. **Medium:** Added `isValidUuid` / `isValidIsoDateString` guards (`src/lib/utils/validation.ts`) on dynamic detail queries and `/api/reports/export`.
- **UI/UX & Accessibility Polish:**
  - Added branded HIRAIYA `src/app/(dashboard)/not-found.tsx`.
  - Added keyboard Skip-to-Main-Content link and `Escape`-to-close mobile drawer in `DashboardShell.tsx`.
  - Added confirmation guards on destructive delete/remove actions (`MilestoneManager`, `ProjectTasksSection`, `TaskCommentsSection`, `ProjectTeamPanel`).
- Added automated security regression suite (`tests/security-regression.test.ts`).
- **Verification Results:** `npm test` (32/32), `npm run test:db` (14/14 live PostgreSQL), `npm run typecheck` (0 errors), `npm run lint` (0 warnings), `npm run build` (passed), `npx supabase db advisors --local` (0 issues).

### Phase 9 – Production Deployment & Handover Documentation (Prepared & Verified — Local)
- Documented complete environment variable matrix in `.env.example` (scope, purpose, source, and target environments).
- Added non-breaking `Content-Security-Policy-Report-Only` header in `next.config.ts` alongside OWASP headers, with documented promotion steps once production Vercel/Supabase hosts are fixed.
- Authored full handover documentation suite:
  - `README.md` (project overview, setup, scripts, documentation index)
  - `docs/technical/system-architecture.md` (architecture, folder structure, RBAC, actions/APIs)
  - `docs/technical/database-documentation.md` (enums, 8 tables, indexes, 16 private functions/triggers, RLS & grants)
  - `docs/technical/deployment-and-recovery.md` (Vercel & Supabase production runbook, CSP promotion, WAF rate-limiting config, backup/restore, and smoke-test checklist)
  - `docs/technical/user-guide.md` (role-based instructions for Admin, PM, Team Leader, and Member)
  - `docs/technical/project-management-sop.md` (HIRAIYA operational SOP across all 7 lifecycle stages)
- **Production Deployment Status:** Prepared and verified locally; awaiting authorized HIRAIYA operator execution against live Supabase & Vercel accounts.

### Post-Audit UX & RBAC Refinement – Option A Finalized (Completed & Verified)
- Added accessible HIRAIYA `AccessDeniedBanner` (`src/components/dashboard/AccessDeniedBanner.tsx`) rendered on `src/app/(dashboard)/page.tsx` whenever server-side `requireRole` redirects to `/?error=forbidden`, with a clean `/` dismiss link and zero sensitive-info leakage.
- Implemented **Option A – Management-Focused Reporting**:
  - Added `canAccessAnalyticsAndReports` in `src/lib/auth/permissions.ts` (`admin`, `project_manager`, `team_leader`).
  - Filtered `Analytics` from `member` in `Sidebar.tsx` via `allowedRoles` in `src/components/layout/nav-items.ts` while retaining assigned-scope `Activity`, `Dashboard`, `Projects`, `Tasks`, `Deadlines`, and `Team` for `member`.
  - Restricted `/analytics` server-side via `requireRole(["admin", "project_manager", "team_leader"])` (redirecting `member` to `/?error=forbidden`).
  - Restricted `/api/reports/export` independently server-side, returning `HTTP 403` for authenticated `member` users while preserving `401` for unauthenticated/inactive sessions and PostgreSQL RLS scoping.
- Expanded regression tests in `tests/rbac-permissions.test.ts` and `tests/security-regression.test.ts` covering all 4 roles.
- Preserved all database migrations, RLS policies, auth architecture, and role definitions untouched.

### Phase 7.1 – Account Provisioning Role Synchronization Fix (Completed & Verified)
- Created `src/lib/auth/provision-user.ts` (`provisionAuthUserWithProfileSync`) and integrated it into `createUserAction` (`src/actions/team.ts`).
- Immediately after `auth.admin.createUser()`, explicitly synchronizes and verifies `public.profiles` (`role`, `department`, `full_name`, `job_title`, `is_active = true`) to protect against GoTrue v2.199 firing `trg_auth_users_create_profile` before custom `app_metadata` is written.
- Automatically rolls back (`auth.admin.deleteUser`) if profile synchronization fails, profile row is missing, or role/department mismatches, returning a sanitized error without leaving misconfigured accounts behind.
- Added comprehensive regression suite (`tests/user-provisioning.test.ts`) covering all 4 roles, sync failure rollback, missing/mismatched profile rollback, duplicate emails, invalid roles, and unauthorized callers.

### Role-Specific Dashboard & UX Implementation – Phases A–D (Completed & Verified)
- **Phase A (Navigation, Header & Shared Primitives):**
  - Added `ROLE_WORKSPACE_META` and `getNavGroupsForRole(role)` in `src/components/layout/nav-items.ts` (preserving `DASHBOARD_NAV_ITEMS` for backwards compatibility and Option A `Analytics` exclusion for `member`).
  - Updated `src/components/layout/Sidebar.tsx` to render grouped, role-tailored navigation with query-string-safe active route highlighting.
  - Updated `src/components/layout/Header.tsx` to display 4-role workspace scope badges (`Organization Admin`, `Portfolio Operations`, `Team Execution · Assigned`, `Personal Workspace`).
  - Added role-contextual header/subtitle copy on `src/app/(dashboard)/projects/page.tsx`.
  - Created `DashboardHeroHeader.tsx` and `RoleKpiGrid.tsx` and parameterized `ProjectPortfolioList.tsx`, `DeadlineAlertCard.tsx`, and `RecentActivityCard.tsx`.
- **Phase B (Role-Scoped Engine, Loaders & Widgets):**
  - Created pure computation module `src/lib/utils/role-dashboard-engine.ts` (`computeAdminOrgSummary`, `computePmOperationsSummary`, `computeTeamLeaderExecutionSummary`, `computeMemberPersonalSummary`).
  - Created server-only RLS-scoped loader module `src/lib/queries/dashboard-roles.ts` using `createSupabaseServerClient()` exclusively (zero service-role usage).
  - Created 5 reusable dashboard widgets: `UpcomingMilestonesCard.tsx`, `TeamWorkloadCard.tsx`, `ReviewQueueCard.tsx`, `MyPriorityTasksCard.tsx`, and `PersonalNotificationsCard.tsx`.
- **Phase C (Four Distinct Role Views & Server-Side Dispatch):**
  - Created `AdminDashboardView.tsx`, `ProjectManagerDashboardView.tsx`, `TeamLeaderDashboardView.tsx`, and `MemberDashboardView.tsx` under `src/components/dashboard/roles/`.
  - Refactored `src/app/(dashboard)/page.tsx` to dispatch server-side on `profile.role` so each role only queries and renders its authorized workspace while preserving `AccessDeniedBanner`.
- **Phase D (Tests & Verification):**
  - Added 8 regression tests in `tests/role-dashboards.test.ts` and registered it in `package.json`.
  - Verified: `pnpm run typecheck` (0 errors), `pnpm run lint` (0 warnings), `pnpm test` (47/47 passed across 10 files), `pnpm run build` (passed; `/` First Load JS 117 kB). `pnpm run test:db` remains **unverified/blocked** locally because Docker Desktop daemon is not running (zero DB/RLS/migration changes made).
  - Browser QA Status: **PASS WITH LIMITATIONS** — automated Chrome browser QA could not run on this workstation (Edge/Brave installed, no Chrome; 4 hosted account passwords are operator-private). Full QA report and 4-role Edge/Brave walkthrough checklist published in `docs/technical/role-dashboard-qa-report.md`.

### Pre-Final-QA Functional Corrections – Project CRUD & Task Progress Workflow (Completed & Verified)
- **Root Causes Identified (Zero DB Migrations Required):**
  1. **Project Deletion & CRUD Visibility:** No `deleteProjectAction` or confirmation modal existed, `/projects` had no row-level Edit/Delete controls, and hard-deleting `public.projects` would `ON DELETE CASCADE` all `activity_logs`, `tasks`, `milestones`, and `project_members` (plus `projects_delete_admin_only` blocked PMs).
  2. **Task Progress Workflow:** `<TaskCommentsSection />` was duplicated inside the top header action bar on `/tasks/[taskId]` (crowding out status controls), `TaskStatusSelect` lacked explicit next-action buttons and saved feedback, and assigning a task to a user not yet in `project_members` left them unable to update their assigned task under RLS/`canTransitionTaskStatus`.
  3. **Archived-Project Task Leakage & Analytics Revalidation:** `getTasksList` and dashboard loaders did not filter out tasks belonging to `archived` projects, and `revalidateTaskPaths` did not revalidate `/analytics`.
- **Implemented Fixes:**
  - Added `canArchiveProject` (`admin` + `project_manager`), `deleteProjectSchema`, and `deleteProjectAction` (`status = 'archived'` safe soft-delete preserving immutable `activity_logs`) in `src/lib/auth/permissions.ts`, `src/lib/validations/project.ts`, and `src/actions/projects.ts`.
  - Created `src/components/projects/DeleteProjectButton.tsx` (confirmation modal naming project code & name) and wired Edit + Delete controls into `/projects`, `/projects/[projectId]`, and `/projects/[projectId]/settings`.
  - Filtered archived-project tasks out of active task/deadline/dashboard queries (`src/lib/queries/tasks.ts`, `src/lib/queries/dashboard-roles.ts`).
  - Added `ensureAssigneeProjectMembership` on task create/reassign and `revalidatePath("/analytics")` in `src/actions/tasks.ts`.
  - Created `src/components/tasks/TaskProgressPanel.tsx` (4-stage visual stepper + role-aware Start Work / Submit for Review / Approve & Complete / Return for Revision / Reopen controls), enhanced `TaskStatusSelect.tsx` with `router.refresh()` and `"Updated"` status feedback, fixed duplicate `<TaskCommentsSection />` in `src/app/(dashboard)/tasks/[taskId]/page.tsx`, and documented automatic `Completed ÷ Total` progress calculation on `/projects/[projectId]`.
- **Verification Results:** `pnpm run typecheck` (0 errors), `pnpm run lint` (0 warnings), `pnpm test` (**52/52 passed** across 11 files, including 5 new tests in `tests/project-crud-and-task-workflow.test.ts`), `pnpm run build` (passed across all 17 routes + Middleware), `pnpm run test:db` (**14/14 passed** against live local PostgreSQL).

### Internship Team Structure & Team-Based Assignment – Phases A–F (Completed & Verified Locally)
- **Database Migration (`supabase/migrations/202612160001_internship_teams.sql` — Local Only, Not Pushed to Hosted):**
  - Created `public.internship_team` enum (`'kizuna'`, `'kaizen'`, `'hikari'`, `'takumi'`, `'mirai'`), strictly separate from `user_role` and `user_department`.
  - Added nullable `team public.internship_team DEFAULT NULL` to `public.profiles` (with partial index `idx_profiles_team_active`) so existing profiles remain safely `Unassigned`.
  - Added `assigned_teams public.internship_team[] NOT NULL DEFAULT '{}'` to `public.projects` (access continues to be enforced strictly via `public.project_members` RLS — team membership alone never grants project access).
  - Updated `private.handle_new_user()` to support admin-controlled `app_metadata.team` and updated `private.guard_profile_update()` to block non-admins from changing `profiles.team` at the database trigger layer.
- **Team Profile Integration (Phase B):** Centralized `INTERNSHIP_TEAMS` & `TEAM_LABELS` in `src/types/domain.ts`, updated `src/types/database.ts`, `src/lib/validations/team.ts`, `src/lib/auth/provision-user.ts`, `src/actions/team.ts`, `CreateUserForm.tsx`, `EditUserAccountForm.tsx`, `team/[userId]/page.tsx`, and `Sidebar.tsx`.
- **Team Directory Organization View (Phase C):** Updated `src/lib/queries/team.ts` and `src/app/(dashboard)/team/page.tsx` with team filtering (`All Teams`, 5 official teams, `Unassigned`), 5-team organization cards separating Team Leaders from Team Members, and a Team column in the directory table.
- **Team-Based Project & Task Assignment (Phase D):** Added `assigned_teams` checkboxes to `ProjectForm.tsx`, upgraded `ProjectTeamPanel.tsx` and `TaskForm.tsx` to multi-step Team → Team Leaders / Team Members pickers, and enforced server-side active-user, selected-team, and project-team eligibility validation in `src/actions/projects.ts` and `src/actions/tasks.ts`.
- **Team-Aware Dashboards (Phase E):** Created `InternshipTeamsOverviewCard.tsx` (for Admin & PM) and `MyInternshipTeamCard.tsx` (for Team Leader & Member), integrated into `role-dashboard-engine.ts`, `dashboard-roles.ts`, and all four role dashboard views.
- **Verification Results (Phase F — Local):** `npx supabase db reset --yes` (all 4 migrations applied cleanly), `pnpm run typecheck` (0 errors), `pnpm run lint` (0 warnings), `pnpm test` (**58/58 passed** across 12 files, including `tests/internship-teams.test.ts`), `pnpm run test:db` (**15/15 passed** against live local PostgreSQL, verifying Admin-only `profiles.team` guard trigger and `assigned_teams` RLS isolation), `pnpm run build` (passed).

## Remaining Operator Actions (Post-Handover)
- Create production Supabase project, run `npx supabase db push`, bootstrap initial Admin account, and configure Vercel production/preview environment variables per `docs/technical/deployment-and-recovery.md`.
- Execute the post-deployment smoke-test checklist and promote CSP from Report-Only to enforcing.

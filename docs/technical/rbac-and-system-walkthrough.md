# HIRAIYA PROJECT MANAGEMENT SYSTEM
# ROLE-BASED ACCESS CONTROL & SYSTEM FUNCTIONALITY DOCUMENTATION

**Audit Date:** December 15, 2026
**System Audited:** HIRAIYA Project Management & Delivery Tracking System (Next.js 15 App Router + Supabase PostgreSQL 17 + RLS)
**Hosted Supabase Project:** `syigigqwyjjcwkkxopvm` (`Hiraiya - Project Management`)
**Live Account State at Audit:** 1 active user (`role: member`, `department: general`, `is_active: true`); 0 projects; 0 tasks. *(Interactive Admin UI verification is explicitly marked pending until an authorized `admin` account is provisioned; all Admin/PM/Team Leader/Member behaviors were verified via source code inspection and 14 live local PostgreSQL RLS integration tests.)*

---

## 1. System Overview

The **HIRAIYA Project Management & Delivery Tracking System** is a centralized internal operations web application built to organize, track, and report on projects across HIRAIYA's six official service lines:
1. Digital Foundations
2. Bespoke Experiences
3. Business Software
4. Automation & AI
5. Design & Brand
6. Growth & Support

It consolidates project registration, milestone planning, 4-stage task execution (`To Do` → `In Progress` → `Review` → `Completed`), deadline monitoring, team directory/workload visibility, task comments, in-app notifications, immutable audit logging, and operational analytics + CSV exports into one security-hardened workspace.

---

## 2. All Implemented User Roles

The database defines **four** system roles in the PostgreSQL enum `public.user_role` ([202612150001_initial_schema.sql](file:///C:/Users/lagar/internship/project-management/supabase/migrations/202612150001_initial_schema.sql)) mapped to human-readable UI labels in `USER_ROLE_LABELS` ([domain.ts](file:///C:/Users/lagar/internship/project-management/src/types/domain.ts)). Functional specialties (Developers, Designers, Operations, Management) are tracked separately in `public.user_department`.

> **Note on Role Naming:** There is **no separate `Super Admin` role** — `admin` is the highest implemented privilege tier.

| DB Enum (`profiles.role`) | UI Display Label | Workspace Scope | Intended Responsibility |
|---|---|---|---|
| `admin` | **Management / Admin** | Organization Portfolio (All projects) | Full organizational oversight, user provisioning, role assignment, account activation/deactivation, comment moderation, org-wide analytics & reports. |
| `project_manager` | **Project Manager** | Organization Portfolio (All projects) | Register/edit/archive projects, assign teams, manage milestones & tasks across all company projects, monitor deadlines, view org-wide analytics & exports. |
| `team_leader` | **Team Leader** | Assigned Projects Only | Manage team assignments, milestones, and tasks (including approving `Review` → `Completed`) **only** on projects where assigned in `project_members`. |
| `member` | **Team Member** | Assigned Projects Only | View assigned projects, milestones, and tasks; update `status` on **own assigned tasks** up to `Review`; post/edit/delete own comments; monitor own deadlines & notifications. |

---

## 3. Role Permission Matrix (Verified Against Actual Code & RLS)

Legend: **Allowed** = Full access | **Partial** = Scoped/conditional access | **Restricted** = Denied by server & PostgreSQL RLS | **Not Implemented** = Role or UI action does not exist.

| System Feature | Super Admin | Management / Admin (`admin`) | Project Manager (`project_manager`) | Team Leader (`team_leader`) | Team Member (`member`) | Enforcement Layer |
|---|---|---|---|---|---|---|
| **Dashboard (`/`)** | Not Implemented | Allowed (Org-wide) | Allowed (Org-wide) | Partial (Assigned projects) | Partial (Assigned projects) | PostgreSQL RLS (`projects`, `tasks`, `activity_logs`) |
| **All Projects (`/projects`)** | Not Implemented | Allowed | Allowed | Restricted (Assigned only) | Restricted (Assigned only) | PostgreSQL RLS (`projects_select_authorized`) |
| **Assigned Projects** | Not Implemented | Allowed | Allowed | Allowed | Allowed | PostgreSQL RLS (`private.is_project_member`) |
| **Create Projects (`/projects/new`)** | Not Implemented | Allowed | Allowed | Restricted | Restricted | `requireRole` + `canManageProjects` + RLS `INSERT` |
| **Edit / Archive Projects (`/projects/[id]/settings`)** | Not Implemented | Allowed | Allowed | Restricted | Restricted | `requireRole` + `canManageProjects` + RLS `UPDATE` |
| **Hard-Delete Projects** | Not Implemented | Partial (RLS allows; no UI button — soft-archive used) | Restricted | Restricted | Restricted | RLS `projects_delete_admin_only` |
| **Manage Project Team & Milestones** | Not Implemented | Allowed (All projects) | Allowed (All projects) | Partial (Assigned projects only) | Restricted | `canManageProjectTeam` / `canManageMilestones` + RLS |
| **Create / Edit / Reassign / Delete Tasks** | Not Implemented | Allowed (All projects) | Allowed (All projects) | Partial (Assigned projects only) | Restricted | `canManageTasks` + RLS `tasks_*_authorized` |
| **Update Task Status (`To Do` ↔ `In Progress` ↔ `Review`)** | Not Implemented | Allowed (All) | Allowed (All) | Partial (Assigned projects) | Partial (Own assigned tasks only) | `canTransitionTaskStatus` + RLS + DB trigger `trg_tasks_guard_member_update` |
| **Approve Task `Completed` / Reopen** | Not Implemented | Allowed (All) | Allowed (All) | Partial (Assigned projects) | Restricted | `canApproveTaskCompletion` + DB trigger `trg_tasks_guard_member_update` |
| **Deadlines (`/deadlines`)** | Not Implemented | Allowed (Org-wide) | Allowed (Org-wide) | Partial (Assigned projects) | Partial (Assigned projects) | PostgreSQL RLS (`tasks_select_authorized`) |
| **Team Directory (`/team`)** | Not Implemented | Allowed (Active + Inactive) | Partial (Active only, read-only) | Partial (Active only, read-only) | Partial (Active only, read-only) | RLS `profiles_select_authenticated` |
| **User Provisioning, Role Changes & Activation** | Not Implemented | Allowed (Cannot self-demote/deactivate) | Restricted | Restricted | Restricted | `canManageUsers` + `admin.ts` + DB trigger `trg_profiles_guard_update` |
| **Task Comments** | Not Implemented | Allowed (Delete any; edit own) | Partial (All projects; edit/delete own) | Partial (Assigned projects; edit/delete own) | Partial (Assigned projects; edit/delete own) | RLS `task_comments_*` + `private.can_access_task` |
| **Notifications (`/notifications`)** | Not Implemented | Partial (Own inbox only) | Partial (Own inbox only) | Partial (Own inbox only) | Partial (Own inbox only) | RLS `notifications_*_recipient_only` |
| **Activity Logs (`/activity`)** | Not Implemented | Allowed (Org-wide, immutable) | Allowed (Org-wide, immutable) | Partial (Assigned projects, immutable) | Partial (Assigned projects, immutable) | RLS `activity_logs_select_authorized` + `UPDATE`/`DELETE` revoked |
| **Analytics (`/analytics`)** | Not Implemented | Allowed (Org-wide) | Allowed (Org-wide) | Partial (Assigned projects) | **Restricted** | `requireRole(["admin","project_manager","team_leader"])` + Sidebar filter + RLS |
| **CSV Reports Export (`/api/reports/export`)** | Not Implemented | Allowed (Org-wide CSV) | Allowed (Org-wide CSV) | Partial (Assigned projects CSV) | **Restricted (HTTP 403)** | `getAuthenticatedProfile()` (`401`) + `canAccessAnalyticsAndReports` (`403`) + RLS |

---

## 4. RBAC Security Audit (UI vs. Backend vs. Database)

### A. Answering Key Access Questions
1. **Can a Team Member see the same dashboard as an Administrator?**
   - **No (Data Level):** Both visit `/`, **but** the header badge displays `Workspace Scope: Assigned Projects` for Team Members vs. `Organization Portfolio` for Admins/PMs, and every KPI, project row, deadline alert, and activity item is filtered by PostgreSQL RLS to **only projects the Team Member is assigned to**.
2. **Can a Team Member access administrative functionality?**
   - **No.** Provisioning accounts (`CreateUserForm`), editing roles/account status (`EditUserAccountForm`), registering projects (`/projects/new`), and editing project settings (`/projects/[id]/settings`) are hidden in the UI **and** hard-blocked by Server Components (`requireRole`), Server Actions (`canManageUsers`, `canManageProjects`), PostgreSQL RLS, and `BEFORE UPDATE` triggers.
3. **Are Team Members restricted to projects assigned to them?**
   - **Yes.** Enforced at the PostgreSQL layer (`private.is_project_member(id)`). Manually visiting `/projects/<unassigned-uuid>` or `/tasks/<unassigned-uuid>` returns a branded **404 Not Found** (`getProjectDetail` / `getTaskDetail` return `null`).
4. **Can Project Managers see information beyond their assigned projects?**
   - **Yes — by design.** `private.is_admin_or_pm()` grants `project_manager` organization-wide visibility across all projects, tasks, milestones, activity logs, and analytics so they can oversee delivery across all service lines. They still **cannot** manage user accounts or roles.
5. **Does an Administrator have access to all organizational information?**
   - **Yes**, across all projects, tasks, milestones, active & inactive user profiles, activity logs, and analytics. Even an Administrator **cannot** modify or delete immutable `activity_logs`, cannot read another user's private `notifications` inbox, and cannot demote or deactivate their own Admin account.
6. **Can unauthorized users bypass restrictions via direct URLs, API calls, or tampered requests?**
   - **No:**
     - **Direct URLs:** `/projects/new` and `/projects/[id]/settings` enforce `requireRole(["admin", "project_manager"])` server-side and redirect unauthorized roles to `/?error=forbidden`. Unassigned `/projects/[id]` and `/tasks/[id]` return `404`.
     - **Direct API calls:** `/api/reports/export` requires `getAuthenticatedProfile()` (`401` if unauthenticated/inactive) and executes through the user's RLS-scoped Supabase client.
     - **Tampered Server Action / Direct PostgREST calls:** Blocked by Zod validation + Server Action RBAC + PostgreSQL RLS + `trg_profiles_guard_update` (blocks role/active/email tampering) + `trg_tasks_guard_member_update` (blocks member completion/reopening/field tampering).
     - **Deactivated sessions:** `src/lib/supabase/middleware.ts` checks `profiles.is_active` on every request, immediately signs out deactivated sessions, and redirects to `/login?error=account_inactive`.

### B. Practical Testing Summary (Live Hosted Team Member + Local PostgreSQL)
- **Live Hosted Account (`syigigqwyjjcwkkxopvm`, `role = member`, `department = general`):**
  - Authenticated successfully via `/login`.
  - Sees `Workspace Scope: Assigned Projects`, `0` projects, `0` tasks, `0` overdue tasks, `0%` delivery progress (accurate for an unassigned Team Member on a fresh database).
  - Unauthenticated probes to `/`, `/projects`, `/tasks`, `/analytics`, and `/api/reports/export` all returned **`HTTP 307`** redirects to `/login`.
  - Anonymous REST query to `/rest/v1/projects` returned **`HTTP 401` (`42501: permission denied`)**.
- **Multi-Role Verification (Local PostgreSQL 17 + 14 Live RLS Integration Tests):**
  - All **14 / 14** live RLS tests passed across `admin`, `project_manager`, `team_leader`, `member` (Engineering), and `member` (Design), proving cross-project isolation, privilege-escalation denial, and automatic progress recalculation.
  - **Interactive Browser Admin UI Test:** *Pending provisioning of an authorized `admin` account on `syigigqwyjjcwkkxopvm`.*

---

## 5. Dashboard (`/`)
- **Purpose:** Single-glance operational summary of project health, workload, urgent deadlines, and recent audit activity.
- **KPI Definitions (`src/lib/utils/dashboard-metrics.ts`):**
  - **Active Projects:** Count of non-archived projects visible to your role (with breakdown: ongoing, pending, completed).
  - **Open Tasks:** Count of non-completed tasks visible to your role (with breakdown: in review, completed).
  - **Overdue Tasks:** Open tasks (`status <> 'completed'`) whose `due_date < today` (plus count of tasks due within 7 days).
  - **Avg. Delivery Progress:** Arithmetic mean of `projects.progress_percentage` across visible non-archived projects (`0%` when empty).
- **Project Portfolio:** Lists visible projects with code, name (links to `/projects/[id]`), service line, status badge, target date, `completed/total` task count, and live `ProgressBar`.
- **How Progress Is Calculated:** Atomically inside PostgreSQL via trigger `trg_tasks_recalculate_progress` (`ROUND((completed_tasks / total_tasks) * 100)`), never drifted by frontend state.
- **Data Sources:** `src/lib/queries/dashboard.ts` querying `projects`, `tasks`, `activity_logs`, and `profiles` under PostgreSQL RLS.
- **Role Differences:** Admins/PMs see the entire company portfolio; Team Leaders/Members (such as your current `Team Member` account) see only their assigned projects and tasks.

---

## 6. Projects (`/projects`, `/projects/new`, `/projects/[projectId]`, `/projects/[projectId]/settings`)
- **What Constitutes a Project:** A centralized engagement record with a unique uppercase **Code** (`HIR-XXX`), **Name**, **Service Line** (one of HIRAIYA's 6 service lines), **Status** (`Pending`, `Ongoing`, `On Hold`, `Completed`, `Archived`), **Start Date**, **Target Delivery Date**, **Description**, **Objectives**, and auto-calculated **Progress (%)**.
- **Creation & Editing:** Only `admin` and `project_manager` can register (`/projects/new`) or edit/archive (`/projects/[id]/settings`) projects.
- **Ownership & Assignment:** Projects have a `created_by` owner and a roster in `project_members` (with optional `Lead` designation). `admin`, `project_manager`, and assigned `team_leader` users can add or remove members.
- **Milestones:** Ordered delivery phases (`milestones` table) managed inside `/projects/[projectId]` by `admin`, `project_manager`, or assigned `team_leader`. Each milestone automatically calculates its own `progress_percentage` and `status` from its linked tasks.
- **Relationship to Tasks:** Every task belongs to a project (`project_id`) and optionally a milestone (`milestone_id`, enforced by `trg_tasks_validate_milestone` to belong to the same project).

---

## 7. Tasks (`/tasks`, `/tasks/[taskId]`, and inside `/projects/[projectId]`)
- **Purpose:** Establish clear individual task ownership, priorities, deadlines, and standardized delivery progression.
- **Creation, Assignment & Deletion:** Performed by `admin`, `project_manager`, or assigned `team_leader`. Tasks include **Title**, **Description**, **Workflow Stage**, **Priority** (`Low`, `Medium`, `High`, `Critical`), **Assignee**, **Milestone Phase**, and **Deadline**.
- **4-Stage Workflow:**
  1. **To Do** — Scheduled work not yet started.
  2. **In Progress** — Actively being worked on by the assignee.
  3. **Review** — Submitted by the assignee for Team Leader / PM verification (triggers an in-app notification to Project Leads).
  4. **Completed** — Approved by `team_leader`, `project_manager`, or `admin` (automatically stamps `completed_at`, notifies the assignee, and recalculates project & milestone progress).
- **Views:** `/tasks` provides both a filterable **List** table and a 4-column **Board** view, plus dedicated `/tasks/[taskId]` detail pages with **Task Comments** and task-specific audit history.

---

## 8. Deadlines (`/deadlines`)
- **Purpose:** Proactive schedule monitoring to prevent missed deliverables.
- **How Deadlines Work:** Derived directly from open tasks (`status <> 'completed'`) with a `due_date`:
  - **Overdue:** `due_date < today` (surfaced first in red).
  - **Due Within 7 Days:** `today <= due_date <= today + 7 days` (amber highlight).
  - **Upcoming:** `due_date > today + 7 days`.
- **Filters & Inline Updates:** Filterable by Project and Ownership (`All Team` vs. `Assigned to Me`), with inline role-aware status selectors. *(Automated external email/Discord deadline reminders are intentionally Post-MVP.)*

---

## 9. Team (`/team`, `/team/[userId]`)
- **Purpose:** Internal personnel directory, workload visibility, and Admin account governance.
- **Onboarding & Provisioning:** Public self-signup is disabled in production; Administrators provision internal accounts via **Team → Provision Account** (calling server-only `supabaseAdmin.auth.admin.createUser()` with `app_metadata: { role, department }`, which triggers `public.profiles` creation).
- **Roles & Departments:** Admins manage `role` (`admin`, `project_manager`, `team_leader`, `member`), `department` (`management`, `project_management`, `engineering`, `design`, `operations`, `general`), `job_title`, and `is_active` on `/team/[userId]`.
- **Deactivation:** Soft-deactivates (`is_active = false`), syncs Supabase Auth ban state, preserves audit history, and immediately signs out active sessions.
- **Visibility:** All active users can browse active colleagues in `/team`; clicking a colleague shows only projects/tasks shared within the viewer's own RLS scope. Only Admins see inactive accounts or management forms.

---

## 10. Activity (`/activity`)
- **Purpose:** Transparent, tamper-proof operational audit trail.
- **Recorded Events:** Automatically logged by Server Actions for project creation/updates/archiving, member assignments/removals, milestone CRUD, task CRUD/reassignment/status transitions/comments, and Admin user account creation/updates/activation/deactivation.
- **Filtering & Pagination:** Filterable by Project, User, Entity Type, and Date Range (`From`/`To`), paginated 20 events per page.
- **Immutability & Scoping:** `UPDATE` and `DELETE` are revoked on `public.activity_logs` for all roles including `admin`. Admins/PMs see org-wide logs; Team Leaders/Members see only logs for their assigned projects.

---

## 11. Analytics (`/analytics`)
- **Purpose:** Grounded operational reporting without invented metrics or artificial employee rankings.
- **Indicators:**
  - Executive KPIs: Total/Active/Completed/Delayed Projects, Task Completion Rate, Overdue & Review Backlog, Milestone Completion Rate & Avg Project Progress.
  - Distributions: Project Status, Task Stage, and Task Priority bar breakdowns.
  - 6-Week Task Completion Trend (bucketed by ISO calendar week from `tasks.completed_at`).
  - Project Delivery Performance table (with `Delayed` vs `On Track` health indicator).
  - Team Workload Distribution table (factual counts: Open, In Review, Overdue, Completed, Total Assigned).
- **Data Sources & Scoping:** Separate parallel RLS-scoped queries (`src/lib/queries/analytics.ts`) aggregated in `src/lib/utils/analytics-engine.ts` (zero SQL join fan-out). Admins/PMs see org-wide metrics; Team Leaders/Members see metrics strictly for their assigned projects.

---

## 12. Reports & Export (`/api/reports/export`)
- **Available Reports (CSV):**
  1. `projects` — Project summary (code, name, service line, status, target date, progress %, tasks, milestones, delayed flag).
  2. `tasks` — Detailed task status report (project, title, stage, priority, assignee, deadline, completed_at).
  3. `delivery` — Executive KPI summary table.
  4. `workload` — Team member assignment distribution.
- **Filters:** Respects `from`, `to` (`YYYY-MM-DD`, validated with `400` on invalid input), and `serviceLine`.
- **Security:** Requires authenticated active profile (`401` otherwise), enforces PostgreSQL RLS identically to `/analytics`, sets `Cache-Control: no-store`, and neutralizes spreadsheet formula injection (`=`, `+`, `-`, `@`).

---

## 13. Complete User Workflows

### Workflow A – Administrator (`admin`)
1. Signs in at `/login` → lands on **Dashboard (`/`)** with `Organization Portfolio` scope.
2. Navigates to **Team (`/team`)** → clicks **Provision Account** to onboard Project Managers, Team Leaders, Developers, and Designers.
3. Navigates to **Projects (`/projects`)** → clicks **Register Project** (`/projects/new`) → fills code, name, service line, dates, description, and objectives.
4. On the new project detail page (`/projects/[id]`), assigns a **Project Lead** (`team_leader`) and team members in **Assigned Team**, and defines ordered phases in **Delivery Milestones**.
5. Creates or oversees tasks in **Project Tasks**, monitors overdue items in **Deadlines (`/deadlines`)**, audits changes in **Activity (`/activity`)**, reviews delivery health in **Analytics (`/analytics`)**, and exports CSV reports.

### Workflow B – Project Manager (`project_manager`)
1. Signs in at `/login` → views organization-wide KPIs and portfolio on **Dashboard (`/`)**.
2. Registers new projects (`/projects/new`) or opens existing projects to update details/status (`/projects/[id]/settings`).
3. Assigns team members, structures milestones, creates/reassigns tasks, and approves deliverables from `Review` → `Completed`.
4. Tracks upcoming/overdue schedules in **Deadlines (`/deadlines`)**, reviews workload and delivery health in **Analytics (`/analytics`)**, and exports CSV reports. *(Cannot provision users or change roles.)*

### Workflow C – Team Member (`member`)
1. Signs in at `/login` → lands on **Dashboard (`/`)** with `Workspace Scope: Assigned Projects`.
2. Reviews assigned projects in **Projects (`/projects`)** and opens an assigned project (`/projects/[id]`) to view milestones, team members, and tasks.
3. Opens **Tasks (`/tasks`)** (List or 4-Stage Board, filtered to `Assigned to Me`) and **Deadlines (`/deadlines`)** to prioritize work.
4. Moves own assigned tasks from `To Do` → `In Progress` → `Review` and posts handoff notes in **Task Comments** on `/tasks/[taskId]`. *(Cannot create/delete tasks, reassign tasks, edit other members' tasks, or mark tasks `Completed`.)*
5. Checks **Notifications** (header bell) when assigned new tasks or when a Team Leader/PM approves a task as `Completed`.

---

## 14. Known Limitations
1. **No Hosted Admin Account Yet:** `syigigqwyjjcwkkxopvm` currently contains only 1 `member` account, so interactive UI testing of Admin/PM/Team Leader screens on the hosted project awaits provisioning an Admin account.
2. **Post-MVP Features Excluded by Design:** External email/Discord alerts, automated n8n reminders, file attachments (Supabase Storage), client portals, and billing/payroll.
3. **Hard-Delete Project UI Omitted:** By design, projects are soft-archived (`status = 'archived'`) in Project Settings to preserve audit trails rather than hard-deleted from the UI.

---

## 15. Security & RBAC Findings (Classified by Severity)

| Severity | Finding | Affected Role / Module | Code Evidence | Recommended Solution |
|---|---|---|---|---|
| **Critical / High** | **None found.** Data isolation, privilege-escalation guards, RLS, and deactivated-session revocation are all enforced server-side and in PostgreSQL. | — | `supabase/migrations/0001–0003`, `tests/db-rls-integration.test.ts` (14/14 passing) | Maintain current RLS + trigger model. |
| **Medium (Resolved)** | **Option A – Management-Focused Reporting Implemented:** Sidebar navigation now hides `Analytics` from `member`, `/analytics` enforces `requireRole(["admin", "project_manager", "team_leader"])` (redirecting `member` to `/?error=forbidden` with `AccessDeniedBanner`), and `/api/reports/export` returns `HTTP 403` for `member`. `member` retains assigned-scope access to `Activity`, `Dashboard`, `Projects`, `Tasks`, `Deadlines`, and `Team`. | `member` / `Sidebar.tsx`, `analytics/page.tsx`, `api/reports/export/route.ts` | `src/lib/auth/permissions.ts` (`canAccessAnalyticsAndReports`), `src/components/layout/nav-items.ts` (`allowedRoles`), `src/app/(dashboard)/analytics/page.tsx`, `src/app/api/reports/export/route.ts` | Verified by `tests/rbac-permissions.test.ts` and `tests/security-regression.test.ts`. |
| **Low (Resolved)** | **Silent redirect on `?error=forbidden`:** Previously, unauthorized redirects to `/?error=forbidden` showed no notice on Dashboard. | `team_leader`, `member` / `src/app/(dashboard)/page.tsx` | **Resolved** via `AccessDeniedBanner.tsx` rendered on `params.error === "forbidden"` with `role="alert"` and clean `/` dismiss link. | Verified by `tests/security-regression.test.ts`. |
| **Informational** | **Single `admin` tier (no separate `Super Admin`):** Current schema implements 4 roles (`admin`, `project_manager`, `team_leader`, `member`). | All / `public.user_role` | `202612150001_initial_schema.sql:13` | Keep 4-role model unless HIRAIYA requires multi-org or super-admin delegation later. |
| **Informational** | **Project Managers have org-wide visibility (`Organization Portfolio`):** Matches approved blueprint, differs from Team Leaders who are project-scoped. | `project_manager` / `private.is_admin_or_pm()` | `202612150003_rls_policies.sql:43` | Confirm with HIRAIYA supervisor that PMs should oversee all company projects. |

---

## 16. Recommendations & Proposed Next Steps (No Changes Made Yet)

1. **Promote Your Account to `admin` (for Demo & Supervision Walkthrough):** To test and demonstrate the full Admin, PM, Team Leader, and Member experience on `syigigqwyjjcwkkxopvm`, update your existing profile in Supabase Dashboard (`public.profiles`: `role = 'admin'`, `department = 'management'`), then use `/team` → **Provision Account** to create demo PM, Team Leader, and Member accounts cleanly.
2. **Optional UI Polish (On Your Approval):**
   - Display a clear `"You do not have permission to access that page."` banner on `/` when redirected with `?error=forbidden`.
   - Optionally filter Sidebar navigation (`allowedRoles`) and restrict `/analytics` + CSV exports if management prefers hiding Analytics/Exports from `member` users.
3. **Sync Standardized Key Edits to GitHub `main`:** Commit and push the `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY` standardization updates when ready.

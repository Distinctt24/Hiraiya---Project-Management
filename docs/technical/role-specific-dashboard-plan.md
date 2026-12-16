# HIRAIYA – Role-Specific Dashboard & User Experience Audit & Implementation Plan

> **Implementation Status:** **Phases A–D Implemented & Verified (Local)** — Zero database migrations, RLS changes, hosted account edits, Git commits, or deployments performed. Awaiting operator approval to commit/push/deploy. See `docs/technical/role-dashboard-qa-report.md` for full verification evidence.  
> **Repository:** `C:\Users\lagar\internship\project-management`  
> **Target Roles:** `admin`, `project_manager`, `team_leader`, `member`

---

## 1. Current Dashboard and Navigation Architecture

### 1.1 Application Shell (`src/app/(dashboard)/layout.tsx` & `src/components/layout/`)
- **`DashboardLayout`** (`src/app/(dashboard)/layout.tsx`): Server Component that loads `requireAuthenticatedProfile()` and `getUnreadNotificationCount()`, then renders `<DashboardShell>`.
- **`Sidebar`** (`src/components/layout/Sidebar.tsx`): Renders a single flat list from `DASHBOARD_NAV_ITEMS` (`src/components/layout/nav-items.ts`) under one hardcoded heading: **`Operations`**.
  - Filtering rule: `DASHBOARD_NAV_ITEMS.filter((item) => !item.allowedRoles || item.allowedRoles.includes(profile.role))`.
  - Only **1 of 7 items** (`Analytics`) sets `allowedRoles: ["admin", "project_manager", "team_leader"]`.
- **`Header`** (`src/components/layout/Header.tsx`): Displays a binary `Workspace Scope` badge via `canViewAllProjects(profile)`:
  - `admin` & `project_manager` → **`Organization Portfolio`**
  - `team_leader` & `member` → **`Assigned Projects`**

### 1.2 Dashboard Entry Point (`src/app/(dashboard)/page.tsx`)
All four roles currently hit the exact same Server Component and render an identical 4-section layout:
1. **Header:** Hardcoded kicker `"Operations Overview"`, title `"Project Dashboard"`, and a binary subtitle toggled only by `canViewAllProjects(profile)`. No role-specific greeting, workspace identity, or quick action buttons.
2. **KPI Row (`KpiGrid.tsx`):** Always renders the exact same 4 cards:
   - `Active Projects`
   - `Open Tasks`
   - `Overdue Tasks`
   - `Avg. Delivery Progress`
3. **Portfolio Table (`ProjectPortfolioList.tsx`):** Always renders the full 6-column project table (`Project`, `Service Line`, `Status`, `Target Date`, `Tasks`, `Progress`).
4. **Bottom Two-Column Grid:** Always renders `DeadlineAlertCard` (left) and `RecentActivityCard` (right).

### 1.3 Data Layer (`src/lib/queries/dashboard.ts`)
- `getDashboardData()` takes **zero arguments** (it does not accept `profile.role` or `profile.id`).
- It runs 4 fixed RLS-scoped queries (`projects`, `tasks`, `activity_logs` limit 8, `profiles` id/name) and calls `computeDashboardMetrics(rawProjects, rawTasks)`.
- It does **not** query `milestones`, `notifications`, `project_members`, or `profiles` role/department/active counts.

### 1.4 Sub-Pages Audit Summary
| Route | Current Role Differentiation | Identical / Generic Elements |
|---|---|---|
| `/` | Only 1-line subtitle (`isOrgWide`) | Same title, same 4 KPIs, same table, same 2 bottom cards, zero quick actions |
| `/projects` | `Register Project` button shown only for `admin` / `project_manager` | Same header `"Portfolio Directory"` & subtitle mentioning *"Register projects..."* shown even to Members |
| `/tasks` | Inline status transition rules & edit/delete controls enforce RBAC | Same default filter (`assignee="all"`) for all roles; Members don't default to `"mine"` |
| `/deadlines` | Inline status updates enforce RBAC | Same header, same 3 sections, same default scope (`all`) for all roles |
| `/team` | `CreateUserForm` & `Account Status` filter shown only for `admin` | Same title `"Team Directory"` and subtitle for all roles |
| `/activity` | RLS scopes rows (org-wide vs assigned projects) | Same header and filter layout for all roles |
| `/analytics` | Restricted server-side via `requireRole(["admin", "project_manager", "team_leader"])`; hidden from Member sidebar | Same layout for `admin`, `project_manager`, and `team_leader` (only 1-line subtitle switches via `isOrgWide`) |

---

## 2. Why All Four Roles Currently See Almost Identical Interfaces

1. **Binary Scope Check Instead of 4-Role Experience Branching:**  
   `page.tsx` and `Header.tsx` only branch on `canViewAllProjects(profile)` (2 states: Admin/PM vs. Team Leader/Member) rather than `profile.role` (4 distinct personas). Consequently:
   - `admin` and `project_manager` see **100% identical** dashboards, headers, and sidebars.
   - `team_leader` and `member` see **100% identical** dashboards and headers (differing only by the `Analytics` sidebar link).
2. **Role-Agnostic Data Aggregation (`getDashboardData`):**  
   - **For `member`:** `getDashboardData()` aggregates *all tasks across assigned projects* (including other teammates' tasks) into `Open Tasks`, `Overdue Tasks`, and `Deadline Attention`. A Member cannot immediately see *their own* tasks, today's priorities, or unread notifications on `/`.
   - **For `admin`:** `getDashboardData()` never summarizes user accounts (active vs. inactive), role distribution, or department breakdown—so Admin has no organizational governance view on `/`.
   - **For `project_manager`:** `getDashboardData()` omits upcoming milestones, delayed projects, and team workload pressure—forcing PMs to click into `/analytics` and `/projects` separately.
   - **For `team_leader`:** `getDashboardData()` omits the **Review Queue** (`status = 'review'` tasks awaiting Team Leader approval) and assigned-team workload coordination.
3. **Zero Dashboard Quick Actions:**  
   None of the four roles have primary workflow shortcuts on `/` (e.g., Admin provisioning users, PM registering a project, Team Leader reviewing submitted tasks, Member jumping straight to their assigned tasks).
4. **Flat Sidebar Hierarchy:**  
   A single `"Operations"` group with identical labels (`Dashboard`, `Projects`, `Tasks`, `Deadlines`, `Team`, `Activity`) gives every role the same visual framing regardless of whether they are managing an organization, coordinating a delivery team, or executing personal tasks.
5. **Empty-State Amplification:**  
   On a newly deployed database with 0 projects and 0 tasks, RLS returns identical empty arrays for every role—making the lack of role-specific structure, copy, KPIs, and quick actions immediately obvious.

---

## 3. Existing Components and Features That Can Be Reused

The codebase already has strong, brand-consistent HIRAIYA components and query utilities that can be composed into distinct role dashboards without reinventing the design system:

| Category | Existing Asset | Path | Reuse Opportunity |
|---|---|---|---|
| **UI Primitives** | `Card`, `Badge`, `Button`, `ProgressBar`, `Table`, `EmptyState` | `src/components/ui/*` | Consistent HIRAIYA styling across all 4 role views |
| **Dashboard Blocks** | `AccessDeniedBanner`, `ProjectPortfolioList`, `DeadlineAlertCard`, `RecentActivityCard`, `KpiGrid` | `src/components/dashboard/*` | Reuse `AccessDeniedBanner` globally; extend/parameterize `ProjectPortfolioList`, `DeadlineAlertCard`, and `RecentActivityCard` with role-specific titles, subtitles, and links |
| **Visual Charts** | `DistributionBarCard`, `CompletionTrendCard` | `src/components/analytics/*` | Reuse `DistributionBarCard` for Admin department/project breakdown, PM project status distribution, and Team Leader task-stage distribution; reuse `CompletionTrendCard` for Admin/PM/TL |
| **Task Widgets** | `TaskPriorityBadge`, `TaskStatusBadge`, `TaskStatusSelect` | `src/components/tasks/*` | Reuse directly inside **Member's "My Priority Tasks"** and **Team Leader's "Awaiting Review"** dashboard cards for live inline status updates |
| **Project Widgets** | `ProjectStatusBadge` | `src/components/projects/StatusBadges.tsx` | Reuse across Admin, PM, and Team Leader portfolio cards |
| **Collaboration** | `getNotificationsList`, `getUnreadNotificationCount` | `src/lib/queries/collaboration.ts` | Reuse for Member's **Personal Notifications** widget on `/` |
| **Analytics Engine** | `getAnalyticsReport`, `computeAnalyticsReport` | `src/lib/queries/analytics.ts`, `src/lib/utils/analytics-engine.ts` | Reuse for Admin, PM, and Team Leader summary metrics (delayed projects, milestone completion, review backlog, team workload) — **never** called for `member` |
| **Team Queries** | `getTeamDirectory` | `src/lib/queries/team.ts` | Reuse for Admin's **Organization Accounts & Departments** summary and Team Leader/PM workload snapshots |
| **RBAC Helpers** | `isAdmin`, `isAdminOrPm`, `canManageUsers`, `canManageProjects`, `canAccessAnalyticsAndReports`, `canApproveTaskCompletion`, `canTransitionTaskStatus` | `src/lib/auth/permissions.ts` | Single source of truth for UI action gating alongside server-side enforcement |

---

## 4. Proposed Dashboard Layout for Each Role

All four dashboards share the HIRAIYA visual system (`#F6F3EB` warm cream canvas, `#233A47` slate headers, `#EA5B0C` brand orange accents, `Space Grotesk` + `DM Sans` typography, responsive `grid` breakpoints) while rendering **distinct server-rendered dashboard views** selected by `profile.role` in `src/app/(dashboard)/page.tsx`.

### 4.1 ADMIN — Organization Control Center
*Goal: Executive & governance oversight across the entire HIRAIYA organization, accounts, departments, and delivery health.*

- **Role Header & Greeting:**  
  - Kicker: `Organization Control Center`  
  - Title: `Welcome back, {FirstName}`  
  - Subtitle: `Organization-wide governance, account oversight, and portfolio delivery health across HIRAIYA.`
  - **Quick Actions Bar:** `Manage Users (/team)`, `Register Project (/projects/new)`, `View Analytics (/analytics)`, `Export Projects CSV (/api/reports/export?type=projects)`
- **Row 1 — 4 Executive KPI Cards:**
  1. `Total Projects` (`ongoing · pending · delayed · completed`)
  2. `Organization Task Completion` (`X%` — `completed / total tasks`, plus `overdue` count)
  3. `Active Personnel` (`active accounts` across `N departments`, plus `inactive` count)
  4. `Review Backlog & Overdue` (`overdue tasks` + `in review` awaiting approval)
- **Row 2 — Organization Health (2-column asymmetric `lg:grid-cols-12`):**
  - **Left (7 cols): Department & Account Overview Card** — Breakdown of active accounts by department (`DistributionBarCard` or compact table) + active/inactive summary + direct link to `/team`.
  - **Right (5 cols): Project Status Distribution Card** — Reuses `DistributionBarCard` across `Pending`, `Ongoing`, `On Hold`, `Completed` + delayed project indicator.
- **Row 3 — Organization-Wide Project Monitoring:**
  - `ProjectPortfolioList` (titled **"Organization Project Portfolio"**) showing top active/delayed projects with link to `"View all projects → /projects"`.
- **Row 4 — Oversight & Governance (2-column `lg:grid-cols-2`):**
  - **Left:** `CompletionTrendCard` (6-week org completion velocity) or `DeadlineAlertCard` ("Critical Organization Deadlines").
  - **Right:** `RecentActivityCard` ("Recent Organization Activity" with link to `/activity`).

---

### 4.2 PROJECT MANAGER — Project Operations
*Goal: Portfolio execution, milestone tracking, deadline control, and cross-team workload balancing.*

- **Role Header & Greeting:**  
  - Kicker: `Project Operations`  
  - Title: `Welcome back, {FirstName}`  
  - Subtitle: `Manage HIRAIYA's delivery portfolio, milestones, schedules, and cross-team workload.`
  - **Quick Actions Bar:** `Register Project (/projects/new)`, `Monitor Deadlines (/deadlines)`, `Task Board (/tasks?view=board)`, `Operational Reports (/analytics)`
- **Row 1 — 4 Operations KPI Cards:**
  1. `Active Portfolio` (`ongoing` + `pending` projects; highlights `delayedProjects` if > 0)
  2. `Milestone Completion` (`completedMilestones / totalMilestones` + `%`)
  3. `Overdue & At-Risk Tasks` (`overdueTasks` + `dueSoonTasks` in 7 days)
  4. `Avg. Delivery Progress` (`averageProgress%` + `reviewBacklog` count)
- **Row 2 — Portfolio & Milestones (`lg:grid-cols-12`):**
  - **Left (8 cols): Active Project Portfolio** — `ProjectPortfolioList` highlighting target dates, overdue counts, and progress bars, with quick link to `/projects/[id]`.
  - **Right (4 cols): Upcoming & Overdue Milestones Card** *(new compact component)* — Next 5–6 open milestones sorted by `due_date` with project code, status badge, and progress %.
- **Row 3 — Team Workload & Deadlines (`lg:grid-cols-2`):**
  - **Left: Team Workload Snapshot Card** *(new compact component powered by existing analytics workload engine)* — Top active team members ordered by open/overdue task load, linking to `/team/[userId]`.
  - **Right: Deadline Attention Card** — Prioritized overdue + 7-day due-soon tasks with assignees and link to `/deadlines`.

---

### 4.3 TEAM LEADER — Team Execution
*Goal: Coordinate assigned projects, unblock team members, approve tasks in Review, and hit upcoming milestones.*

- **Role Header & Greeting:**  
  - Kicker: `Team Execution`  
  - Title: `Welcome back, {FirstName}`  
  - Subtitle: `Coordinate your assigned projects, approve deliverables in review, and track team progress.`
  - **Quick Actions Bar:** `Review Queue (/tasks?status=review)`, `Task Board (/tasks?view=board)`, `Team Deadlines (/deadlines)`, `Assigned Analytics (/analytics)`
- **Row 1 — 4 Execution KPI Cards (strictly scoped to assigned projects):**
  1. `Assigned Projects` (`total` assigned + `ongoing` count)
  2. `Awaiting My Review` (`status = 'review'` count — highlighted in brand orange/amber when > 0)
  3. `Team Overdue Tasks` (`overdueTasks` + `dueSoonTasks` within 7 days)
  4. `Team Completion Rate` (`completedTasks / totalTasks`% across assigned projects)
- **Row 2 — Action-First Execution (`lg:grid-cols-12`):**
  - **Left (7 cols): Tasks Awaiting Review Card** *(new component)* — Lists tasks in `status = 'review'` inside the Team Leader's assigned projects with inline `TaskStatusSelect` so the Team Leader can approve (`Completed`) or send back (`In Progress`) directly from `/`.
  - **Right (5 cols): Team Workload & Task Distribution** — `DistributionBarCard` showing `To Do`, `In Progress`, `Review`, `Completed` across assigned projects + compact assigned-team workload list (only teammates on their assigned projects).
- **Row 3 — Assigned Projects (`ProjectPortfolioList`):**
  - Compact table titled **"My Assigned Projects"** with direct link to each project's tasks & milestones.
- **Row 4 — Deadlines & Team Activity (`lg:grid-cols-2`):**
  - **Left:** `DeadlineAlertCard` ("Upcoming Team Deadlines").
  - **Right:** `RecentActivityCard` ("Assigned Project Activity").

---

### 4.4 TEAM MEMBER — Personal Workspace
*Goal: Zero administrative noise — focus immediately on "What do I need to do today, what is due soon, and how am I progressing?"*

- **Role Header & Greeting:**  
  - Kicker: `Personal Workspace`  
  - Title: `Welcome back, {FirstName}`  
  - Subtitle: `Your assigned tasks, upcoming deadlines, and project updates.`
  - **Quick Actions Bar:** `My Tasks (/tasks?assignee=mine)`, `My Board (/tasks?assignee=mine&view=board)`, `My Deadlines (/deadlines?scope=mine)`, `Notifications (/notifications)`
- **Row 1 — 4 Personal KPI Cards (strictly filtered to `assignee_id === profile.id`):**
  1. `My Open Tasks` (`to_do` + `in_progress` assigned to me)
  2. `Due Today / Overdue` (my overdue tasks + tasks due today/within 7 days)
  3. `In Review` (my submitted tasks awaiting Lead/PM approval)
  4. `My Completed Tasks` (`completed` count + personal completion rate %)
- **Row 2 — Today's Priorities & Personal Task Queue (`lg:grid-cols-12`):**
  - **Left (8 cols): My Priority Tasks Card** *(new component)* — Displays only tasks assigned to `profile.id` (excluding `completed`), sorted by: **Overdue → Critical/High Priority → Earliest Due Date**. Includes inline `TaskStatusSelect` (enforcing Member rules: `To Do` ↔ `In Progress` ↔ `Review`, never `Completed`) and link to `/tasks/[taskId]`.
  - **Right (4 cols): My Upcoming Deadlines Card** — Reuses `DeadlineAlertCard` filtered **strictly to `assignee_id === profile.id`** (no clutter from teammates' deadlines).
- **Row 3 — Assigned Projects & Personal Updates (`lg:grid-cols-2`):**
  - **Left: My Assigned Projects Card** — Compact card list (not a heavy executive table) showing only projects where the Member is assigned, with project code, status badge, target date, and their personal task count on that project.
  - **Right: Recent Notifications & Personal Activity Card** — Shows the Member's latest 5 unread/recent notifications (task assignments, status reviews, comments) with direct links, plus a link to `/notifications` and `/activity`.

---

## 5. Role-Specific Comparison Matrix

| Dashboard Dimension | Admin (`admin`) | Project Manager (`project_manager`) | Team Leader (`team_leader`) | Team Member (`member`) |
|---|---|---|---|---|
| **Workspace Identity** | Organization Control Center | Project Operations | Team Execution | Personal Workspace |
| **Header Scope Badge** | `Organization Admin` (brand orange/slate) | `Portfolio Operations` (slate) | `Team Execution · Assigned` (amber/slate) | `Personal Workspace` (neutral) |
| **Data Scope** | Organization-wide (RLS) | Organization-wide (RLS) | Assigned projects only (RLS) | Assigned projects (RLS) + **My Tasks (`assignee_id = me`)** prioritized |
| **Primary KPIs (4)** | Total Projects · Org Completion % · Active Personnel · Review & Overdue | Active Portfolio & Delayed · Milestone Completion · Overdue/At-Risk · Avg Progress | Assigned Projects · Awaiting Review · Team Overdue · Team Completion % | My Open Tasks · Due Soon/Overdue · My In Review · My Completed |
| **Primary Focal Widget** | Dept/Account Overview + Status Distribution | Active Portfolio + Upcoming Milestones | **Tasks Awaiting Review** (inline approve) | **My Priority Tasks** (inline status update) |
| **Secondary Widgets** | Org Project Portfolio · 6-Week Trend · Org Activity | Team Workload Snapshot · Org Deadlines | Team Workload/Stage Distribution · Assigned Projects · Team Deadlines & Activity | My Upcoming Deadlines · Compact Assigned Projects · Recent Notifications |
| **Quick Actions** | Manage Users · Register Project · Analytics · Export CSV | Register Project · Deadlines · Task Board · Reports | Review Queue · Task Board · Deadlines · Analytics | My Tasks · My Board · My Deadlines · Notifications |
| **Analytics & CSV Export** | Full Org-Wide | Full Org-Wide | Assigned Projects Only | **Blocked (Hidden + HTTP 403 / Redirect)** |
| **User Account Management** | **Full (Create/Edit/Deactivate)** | Directory Read-Only | Directory Read-Only | Directory Read-Only |
| **Admin Metrics Visible?** | Yes | Portfolio Ops Only (no account mgmt) | No | **No** |

---

## 6. Role-Specific Statistics & Data Sources

All queries execute through `createSupabaseServerClient()` (never the Admin/Secret client), preserving full PostgreSQL RLS enforcement.

| Role | Query Function (Proposed) | Tables Queried (RLS-Scoped) | Key Computed Metrics |
|---|---|---|---|
| **Admin** | `getAdminDashboardData()` | `projects`, `tasks`, `profiles` (role, department, is_active), `activity_logs` (limit 8) | Project counts by status + delayed count; org task completion %; active vs. inactive user counts; personnel count per department; 6-week completion trend; org deadlines & recent activity |
| **Project Manager** | `getPmDashboardData()` | `projects`, `milestones`, `tasks`, `profiles` (active), `activity_logs` (limit 6) | Active/delayed project counts; milestone completion % & upcoming 6 milestones; overdue & 7-day due-soon tasks; per-member workload summary (reusing `analytics-engine`); portfolio table |
| **Team Leader** | `getTeamLeaderDashboardData(userId)` | `projects`, `project_members`, `tasks`, `profiles` (active), `activity_logs` (limit 6) | Assigned project count; `reviewQueue` (`status = 'review'`); assigned-team task stage distribution; assigned-team workload (filtered strictly to members of the TL's assigned projects); team overdue/due-soon alerts |
| **Member** | `getMemberDashboardData(userId)` | `projects`, `tasks` (filtered to `assignee_id = userId` for personal KPIs/list), `notifications` (limit 5), `activity_logs` (limit 5) | Personal KPIs (`myOpen`, `myOverdue`, `myDueSoon`, `myInReview`, `myCompleted`); prioritized personal task list (with `isProjectMember = true` for `TaskStatusSelect`); personal deadlines; compact assigned projects list; recent notifications |

> **Important Scoping Note for Team Leader Workload:**  
> Because `profiles` is readable by all active users (for the Team Directory), `getTeamLeaderDashboardData()` must filter the Team Workload widget to `user_id`s present in `project_members` for the Team Leader's RLS-visible projects—preventing unrelated organization personnel from cluttering the Team Leader's execution view.

---

## 7. Role-Specific Quick Actions

Every quick action links strictly to an existing, server-authorized route (no dead buttons, no unauthorized links):

| Role | Primary CTA (Brand Orange) | Secondary Actions (Outline) |
|---|---|---|
| **Admin** | `Manage Users` → `/team` | `Register Project` (`/projects/new`), `Analytics` (`/analytics`), `Projects CSV` (`/api/reports/export?type=projects`) |
| **Project Manager** | `Register Project` → `/projects/new` | `Deadlines` (`/deadlines`), `Task Board` (`/tasks?view=board`), `Reports` (`/analytics`) |
| **Team Leader** | `Review Queue` → `/tasks?status=review` | `Task Board` (`/tasks?view=board`), `Deadlines` (`/deadlines`), `Analytics` (`/analytics`) |
| **Member** | `My Tasks` → `/tasks?assignee=mine` | `My Board` (`/tasks?assignee=mine&view=board`), `My Deadlines` (`/deadlines?scope=mine`), `Notifications` (`/notifications`) |

---

## 8. Navigation Differences (Sidebar & Header)

Preserve all 7 existing routes and existing Option A RBAC restrictions while organizing `Sidebar.tsx` into **role-tailored navigation groups, ordering, and labels**:

### 8.1 Proposed Sidebar Structure by Role

| Role | Group 1 (Primary) | Group 2 (Secondary / Oversight) | Hidden Items |
|---|---|---|---|
| **Admin** | **Control Center:** Control Center (`/`), Projects (`/projects`), Tasks (`/tasks`), Deadlines (`/deadlines`) | **Governance & Insights:** Team & Accounts (`/team`), Analytics & Reports (`/analytics`), Audit Activity (`/activity`) | None |
| **Project Manager** | **Portfolio Delivery:** Operations (`/`) , Projects (`/projects`), Tasks (`/tasks`), Deadlines (`/deadlines`) | **Insights & Team:** Analytics & Reports (`/analytics`), Team Directory (`/team`), Activity Log (`/activity`) | None |
| **Team Leader** | **Team Execution:** Team Hub (`/`), My Projects (`/projects`), Team Tasks (`/tasks`), Deadlines (`/deadlines`) | **Tracking:** Team Analytics (`/analytics`), Team Directory (`/team`), Project Activity (`/activity`) | None |
| **Member** | **My Workspace:** My Workspace (`/`), My Tasks (`/tasks?assignee=mine`), My Deadlines (`/deadlines?scope=mine`), My Projects (`/projects`) | **Collaboration:** Team Directory (`/team`), Project Activity (`/activity`) | **`Analytics`** (hidden + server-blocked) |

### 8.2 Minor Contextual Polish on Sub-Pages (Non-Breaking)
- **`Header.tsx`:** Replace the 2-state `Workspace Scope` badge with a 4-role badge (`Organization Admin`, `Portfolio Operations`, `Team Execution`, `Personal Workspace`) so the active role context is unmistakable on every page.
- **`/projects` subtitle:** Show `"Register projects, monitor delivery schedules..."` only for `admin`/`project_manager`; show `"Projects assigned to you and their live delivery progress."` for `team_leader`/`member`.
- **`/tasks` & `/deadlines`:** Keep all existing filters intact; Members clicking sidebar links (`My Tasks`, `My Deadlines`) land pre-filtered to `assignee=mine` / `scope=mine`, while still being able to switch to `All` within their assigned projects if needed.

---

## 9. Missing Functionality & Dependencies

Separating **capabilities that already exist** from **net-new UI/query additions** needed to fulfill the target role experiences:

### 9.1 Required Additions (In Scope for Dashboard Implementation)
1. **Role-Scoped Dashboard Query Module (`src/lib/queries/dashboard-roles.ts`):**  
   Specialized server-side loaders (`getAdminDashboardData`, `getPmDashboardData`, `getTeamLeaderDashboardData`, `getMemberDashboardData`) that fetch only what each role needs (avoiding over-fetching `milestones` or `notifications` for roles that don't display them).
2. **4 Role Dashboard View Components (`src/components/dashboard/roles/`):**
   - `AdminDashboardView.tsx`
   - `ProjectManagerDashboardView.tsx`
   - `TeamLeaderDashboardView.tsx`
   - `MemberDashboardView.tsx`
   - Plus a shared `DashboardHeroHeader.tsx` (greeting, role kicker, subtitle, quick actions) and a flexible `RoleKpiGrid.tsx` (accepting dynamic KPI card definitions instead of 4 hardcoded labels).
3. **4 New Focused Dashboard Widgets (`src/components/dashboard/`):**
   - `UpcomingMilestonesCard.tsx` (for PM)
   - `TeamWorkloadCard.tsx` (for PM & Team Leader, reusing `analytics-engine` workload shape)
   - `ReviewQueueCard.tsx` (for Team Leader, with inline `TaskStatusSelect`)
   - `MyPriorityTasksCard.tsx` + `PersonalNotificationsCard.tsx` (for Member, with inline `TaskStatusSelect` and notification links)
4. **Role-Aware Sidebar Configuration (`src/components/layout/nav-items.ts` & `Sidebar.tsx`):**  
   Support grouped navigation sections and role-specific labels/default hrefs while keeping `allowedRoles` enforcement and existing route active-state matching clean.

### 9.2 Out-of-Scope / Future Gaps (Documented Separately, Not Needed for This Rollout)
- **Quick "Create Task" Modal directly from `/`:** Task creation currently lives inside `/projects/[projectId]` (which requires selecting a project & milestone). Adding a global quick-create task modal can be a follow-up enhancement if desired.
- **Self-Service `/reset-password` Page:** Currently passwords are set by Admin/Supabase Auth; a dedicated recovery page is a separate auth feature.
- **Real-Time WebSocket Subscriptions:** Dashboard uses Next.js Server Components with `force-dynamic` and server-action `revalidatePath("/")`; live Supabase Realtime subscriptions are not currently implemented and not required for this phase.

---

## 10. Security and Data-Scoping Considerations

All changes are strictly **presentation + server-side data-shaping** on top of the verified security baseline:

1. **Zero Database / RLS / Migration Changes:** No edits to `supabase/migrations/*`, RLS policies, triggers, or grants.
2. **Server-Side Role Dispatch Only:** `src/app/(dashboard)/page.tsx` reads `profile = await requireAuthenticatedProfile()` on the server and renders *only* the matching role's dashboard component—an unauthorized role's dashboard markup and data are never fetched or serialized into the RSC payload.
3. **No Admin/Secret Client on Dashboards:** All dashboard loaders strictly use `createSupabaseServerClient()` (user JWT + PostgreSQL RLS). `createSupabaseAdminClient()` remains isolated to `src/actions/team.ts`.
4. **Member Restrictions Preserved:**
   - `member` never calls `getAnalyticsReport()`, never sees `Analytics` in the sidebar, and remains server-blocked from `/analytics` (`requireRole` → `/?error=forbidden`) and `/api/reports/export` (`HTTP 403`).
   - Inline `TaskStatusSelect` inside `MyPriorityTasksCard` passes `canApproveCompletion={false}` (mirroring the database `private.guard_member_task_update()` trigger so Members cannot mark tasks `Completed`).
5. **Admin-Only Account Governance Preserved:** Only `admin` sees inactive account counts, `Team & Accounts` management framing, and `CreateUserForm` / `EditUserAccountForm` (enforced server-side in `src/actions/team.ts` and `profiles` RLS).
6. **Zero Cross-Project Leakage:** Team Leader's `ReviewQueueCard`, `TeamWorkloadCard`, and `AssignedProjects` and Member's `MyPriorityTasksCard` rely on RLS-filtered queries + explicit `project_members` / `assignee_id` scoping.

---

## 11. Recommended Implementation Phases

### Phase A — Navigation, Header & Shared Dashboard Primitives
- Refactor `src/components/layout/nav-items.ts`, `Sidebar.tsx`, and `Header.tsx` for grouped role-specific navigation, role labels, and 4-role workspace scope badges (preserving Option A `Analytics` restriction).
- Add `DashboardHeroHeader.tsx` and generic `RoleKpiGrid.tsx` in `src/components/dashboard/`.
- Add role-appropriate subtitle copy on `/projects` (`src/app/(dashboard)/projects/page.tsx`).

### Phase B — Role-Specific Data Loaders & Reusable Dashboard Widgets
- Create `src/lib/queries/dashboard-roles.ts` with pure, unit-testable helper functions for Admin, PM, Team Leader, and Member metrics & filtering (e.g., personal task priority sorting, review queue extraction, department breakdown, assigned-team workload filtering).
- Build the 5 compact widgets: `UpcomingMilestonesCard`, `TeamWorkloadCard`, `ReviewQueueCard`, `MyPriorityTasksCard`, and `PersonalNotificationsCard`.

### Phase C — Four Distinct Role Dashboard Views & Integration
- Implement `AdminDashboardView`, `ProjectManagerDashboardView`, `TeamLeaderDashboardView`, and `MemberDashboardView`.
- Update `src/app/(dashboard)/page.tsx` to dispatch on `profile.role` and load only that role's dataset.
- Preserve `AccessDeniedBanner` across all 4 role views.

### Phase D — Automated Tests, Responsive QA & Verification
- Add unit tests in `tests/` verifying:
  - Role-specific navigation config (especially Member's exclusion from `Analytics` and default `My Tasks` / `My Deadlines` hrefs).
  - Personal task filtering & priority sorting for `member` (no teammate tasks leaked into personal KPIs).
  - Review queue filtering & assigned-team workload scoping for `team_leader`.
  - Admin department/account summary aggregation and PM milestone/delayed-project metrics.
- Run full verification suite: `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run build`, and `pnpm run test:db`.
- Verify responsive layouts across desktop, tablet, and mobile viewports and confirm all 4 provisioned accounts display genuinely distinct workspaces.

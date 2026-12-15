# HIRAIYA – System Documentation

## 1. System Architecture

HIRAIYA's Project Management and Delivery Tracking System is built on a **Next.js 15 App Router (RSC-first)** architecture backed by **Supabase (PostgreSQL + Auth + Row Level Security)**.

```mermaid
flowchart TB
    Browser["Browser Client\nInteractive Islands ('use client')"]
    MW["Next.js Middleware\nSession Refresh + Active-Profile Guard"]
    RSC["React Server Components\nDashboards, Directories, Detail Pages"]
    SA["Server Actions & Route Handlers\nZod Validation + Server RBAC + CSV Export"]
    Auth["Supabase Auth (GoTrue)\nCookie-Based SSR Sessions"]
    PG["PostgreSQL + RLS + Private Triggers\n8 Tables, 16 Private Functions, Immutable Audit Logs"]

    Browser -->|HTTP / Navigation| MW
    MW -->|Verified Active Session| RSC
    Browser -->|Form / Mutation| SA
    RSC -->|SSR Client| Auth
    RSC -->|RLS-Scoped Reads| PG
    SA -->|Zod + RBAC + RLS Writes| PG
```

### Core Architectural Decisions
1. **Server Components by Default:** All page-level queries run on the server (`src/lib/queries/*`) using `createSupabaseServerClient()`, keeping client bundles lean and preventing direct client-side data scraping.
2. **Dynamic Authenticated Shell:** `src/app/(dashboard)/layout.tsx` sets `export const dynamic = "force-dynamic"` so user-specific, role-scoped HTML is never statically cached across users.
3. **Defense-in-Depth Authorization:** Every protected operation is enforced at **three layers**:
   - **Middleware (`src/middleware.ts`):** Refreshes SSR cookies, blocks unauthenticated access, and immediately signs out deactivated accounts (`profiles.is_active = false`).
   - **Server Actions / Route Handlers (`src/actions/*`, `src/app/api/*`):** Verify `getAuthenticatedProfile()`, validate inputs with Zod (`src/lib/validations/*`), and check `src/lib/auth/permissions.ts`.
   - **PostgreSQL RLS & Triggers (`supabase/migrations/*`):** Enforce row-level isolation, immutable `activity_logs`, and privilege-escalation guards directly inside the database.
4. **Zero Secret Key Exposure:** `SUPABASE_SECRET_KEY` (`sb_secret_...`) is isolated strictly inside `src/lib/supabase/admin.ts` (`import "server-only"`) and used only for Admin user provisioning and Auth ban synchronization.
5. **No SQL Join Fan-Out in Analytics:** `src/lib/queries/analytics.ts` fetches `projects`, `milestones`, `tasks`, and `profiles` in parallel and aggregates them in pure TypeScript (`src/lib/utils/analytics-engine.ts`), eliminating duplicate counting and enabling deterministic unit tests.

---

## 2. Application Folder Structure

```text
project-management/
├── docs/
│   ├── brand/                        # Official HIRAIYA Brand Identity Deck PDF
│   ├── project-requirements/         # Intern Project Development Plan PDF
│   └── technical/                    # Living technical, QA, deployment, user & SOP docs
├── public/brand/                     # Unmodified official HIRAIYA SVGs
├── supabase/
│   ├── config.jsonc                  # Local Supabase CLI stack configuration
│   ├── migrations/                   # Sequential SQL migrations (0001, 0002, 0003)
│   └── seed.sql                      # Local development/staging seed script only
├── src/
│   ├── middleware.ts                 # Auth & active-profile route guard
│   ├── app/
│   │   ├── (auth)/login/             # Branded sign-in page
│   │   ├── (dashboard)/              # Authenticated workspace (force-dynamic)
│   │   │   ├── page.tsx              # Project Dashboard (/)
│   │   │   ├── projects/             # Directory, /new, /[projectId], /[projectId]/settings
│   │   │   ├── tasks/                # List/Board tracker, /[taskId] detail + comments
│   │   │   ├── deadlines/            # Overdue, Due Soon, Upcoming schedule monitor
│   │   │   ├── team/                 # Directory, /[userId] profile + Admin controls
│   │   │   ├── activity/             # Paginated global audit log
│   │   │   ├── notifications/        # In-app notification center
│   │   │   └── analytics/            # Executive analytics & CSV export links
│   │   └── api/
│   │       ├── auth/callback/        # PKCE auth callback (open-redirect sanitized)
│   │       └── reports/export/       # Authenticated, RLS-scoped CSV download API
│   ├── actions/                      # Server Actions (auth, projects, milestones, tasks, team, collaboration)
│   ├── components/                   # Brand, UI primitives, layout, dashboard, projects, tasks, team, collaboration, analytics
│   ├── lib/
│   │   ├── auth/                     # permissions.ts, session.ts
│   │   ├── queries/                  # Server-only RLS-scoped data loaders & notification dispatcher
│   │   ├── supabase/                 # client.ts, server.ts, middleware.ts, admin.ts
│   │   ├── utils/                    # analytics-engine, dashboard-metrics, csv, dates, notifications, validation, cn
│   │   └── validations/              # Zod schemas (auth, project, milestone, task, team, collaboration)
│   └── types/                        # database.ts (Supabase types), domain.ts (labels & enums)
└── tests/                            # 8 offline unit/security suites + 1 live local PostgreSQL RLS suite
```

---

## 3. User Roles & Permissions Summary

| System Role (`profiles.role`) | Visibility Scope | Capabilities |
|-------------------------------|------------------|--------------|
| **`admin`** (Management / Admin) | Organization-wide | Full project, milestone, task, team, and analytics access; only role allowed to provision accounts, change roles, activate/deactivate accounts, delete projects, or moderate others' comments. Cannot demote or deactivate own account. |
| **`project_manager`** (Project Manager) | Organization-wide | Register, edit, and archive projects; manage team assignments, milestones, and tasks across all projects; view org-wide analytics and activity logs. Cannot manage user accounts/roles. |
| **`team_leader`** (Team Leader) | Assigned projects only | Manage project members, milestones, and tasks (including approving `Review` → `Completed`) strictly on projects where they are assigned in `project_members`. Cannot register projects or manage user accounts. |
| **`member`** (Developer / Designer / Staff) | Assigned projects only | View assigned projects, milestones, tasks, and activity logs; update `status` on own assigned tasks up to `Review` (cannot mark `Completed`, reopen `Completed`, or edit other fields); post/edit/delete own comments; manage own notifications. |

---

## 4. Server Actions & API Endpoints

| Module | Operations | Authorization |
|--------|------------|---------------|
| `src/actions/auth.ts` | `signInAction`, `signOutAction` | Verifies active `profiles.is_active` on sign-in |
| `src/actions/projects.ts` | `createProjectAction`, `updateProjectAction`, `assignProjectMemberAction`, `removeProjectMemberAction` | `admin`/`project_manager` for project CRUD; + assigned `team_leader` for team assignment |
| `src/actions/milestones.ts` | `createMilestoneAction`, `updateMilestoneAction`, `deleteMilestoneAction` | `admin`, `project_manager`, or assigned `team_leader` |
| `src/actions/tasks.ts` | `createTaskAction`, `updateTaskAction`, `updateTaskStatusAction`, `deleteTaskAction` | `admin`, `project_manager`, or assigned `team_leader` for CRUD; assigned `member` for own status (`<= review`) |
| `src/actions/team.ts` | `createUserAction`, `updateUserAccountAction` | `admin` only (blocks self-demotion/deactivation) |
| `src/actions/collaboration.ts` | `createCommentAction`, `updateCommentAction`, `deleteCommentAction`, `markNotificationReadAction`, `markAllNotificationsReadAction` | Task project access for comments (author-only edit, author/admin delete); recipient-only for notifications |
| `GET /api/auth/callback` | PKCE code exchange | Open-redirect sanitized via `sanitizeRedirectPath` |
| `GET /api/reports/export` | CSV download (`projects`, `tasks`, `delivery`, `workload`) | `getAuthenticatedProfile()` (`401` if unauthenticated/inactive), RLS-scoped, `Cache-Control: no-store`, formula-injection neutralized |

---

## 5. Error Handling & Resilience
- **Global & Dashboard Boundaries:** `src/app/(dashboard)/loading.tsx` (skeleton UI), `src/app/(dashboard)/error.tsx` (retryable error card), and `src/app/(dashboard)/not-found.tsx` (branded 404/unauthorized resource page).
- **Input Validation:** Every Server Action validates `FormData` with Zod before touching Supabase; dynamic detail routes validate UUID format (`isValidUuid`) before querying PostgreSQL.
- **Explicit Out-of-Scope (Post-MVP):** External email/Discord reminders, file storage/attachments, client-facing portals, and billing/payroll remain intentionally excluded per the approved Intern Project Development Plan.

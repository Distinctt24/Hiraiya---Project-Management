# HIRAIYA – Project Management & Delivery Tracking System

Centralized internal web application for HIRAIYA to register projects, structure delivery milestones, assign and track tasks, monitor deadlines, collaborate via comments and in-app notifications, and review operational analytics across all HIRAIYA service lines.

---

## Main Features

- **Project Dashboard (`/`):** Role-scoped KPI overview, project portfolio with live auto-calculated progress, prioritized deadline alerts, and recent activity feed.
- **Project Registration & Management (`/projects`):** Filterable portfolio directory, project registration (`/projects/new`), settings/archiving (`/projects/[projectId]/settings`), project member assignment, and ordered milestone management.
- **Task Management & 4-Stage Workflow (`/tasks`, `/tasks/[taskId]`):** List and 4-column Board views (`To Do` → `In Progress` → `Review` → `Completed`), priority levels (`Low`, `Medium`, `High`, `Critical`), assignee tracking, automatic completion timestamps, and PostgreSQL trigger-driven project/milestone progress recalculation.
- **Deadline Monitoring (`/deadlines`):** Dedicated schedule monitor prioritizing Overdue, Due Within 7 Days, and Upcoming tasks.
- **Team Directory & Admin Account Management (`/team`, `/team/[userId]`):** Searchable personnel directory, workload visibility, and Admin-only account provisioning, role management, and activation/deactivation.
- **Collaboration & Audit Trail (`/notifications`, `/activity`):** Task comments with author-only edit and author/Admin delete, deduplicated permission-checked in-app notifications, and paginated immutable `activity_logs`.
- **Operational Analytics & CSV Reports (`/analytics`, `/api/reports/export`):** Project/task/milestone KPIs, 6-week completion trend, delayed project detection, factual team workload distribution, date-range/service-line filtering, and formula-injection-safe CSV exports.

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router, React Server Components), React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons, `Inter` font (`next/font/google`)
- **Backend & Database:** Supabase (PostgreSQL, Auth, SSR cookie sessions via `@supabase/ssr`, Row Level Security, PL/pgSQL triggers)
- **Validation & Testing:** Zod, Vitest (unit, static security audit, and live local PostgreSQL RLS integration tests)
- **Hosting Target:** Vercel (Frontend/Server Actions/Route Handlers) + Supabase Managed PostgreSQL

---

## Prerequisites

- **Node.js** 20+ and **npm** 10+
- **Docker Desktop** (for running the local Supabase PostgreSQL + Auth stack)
- **Supabase CLI** (invoked via `npx supabase`, v3.x tested)

---

## Local Installation & Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the local Supabase stack and apply migrations + seed data:**
   ```bash
   npx supabase start
   npx supabase db reset --yes
   ```

3. **Configure local environment variables:**
   Copy `.env.example` to `.env.local` and fill in the `API_URL`, `ANON_KEY`, and `SERVICE_ROLE_KEY` printed by `npx supabase status`:
   ```powershell
   Copy-Item .env.example .env.local
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

> **Local Development Accounts:** `supabase/seed.sql` seeds 5 role-diverse local accounts (`@hiraiya.local`) for development and integration testing only. See `supabase/seed.sql` for local test account emails. **Never run `seed.sql` against production.**

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Next.js development server (`http://localhost:3000`) |
| `npm run build` | Build production Next.js bundle |
| `npm run start` | Start production Next.js server |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`next/core-web-vitals`, `next/typescript`) |
| `npm test` | Run offline unit, validation, analytics, RBAC, and SQL security audit tests (32 tests) |
| `npm run test:db` | Run live local PostgreSQL RLS, trigger, and privilege-escalation tests (14 tests; requires local Supabase running) |

---

## Documentation Index

| Document | Audience | Purpose |
|----------|----------|---------|
| [System Documentation](docs/technical/system-architecture.md) | Developers / Architects | Architecture, folder structure, RBAC, Server Actions, APIs, and design decisions |
| [Database Documentation](docs/technical/database-documentation.md) | DBAs / Backend Devs | Schema, enums, constraints, indexes, triggers, private functions, RLS policies, and backup/restore |
| [Production Deployment & Recovery Guide](docs/technical/deployment-and-recovery.md) | DevOps / Admins | Vercel & Supabase setup, migrations, CSP, WAF rate limiting, recovery procedures, and smoke tests |
| [Supabase Quickstart](docs/technical/supabase-setup.md) | Developers | Connecting local/remote Supabase and bootstrapping the first Admin account |
| [User Guide](docs/technical/user-guide.md) | All HIRAIYA Staff | Role-by-role operational instructions (Admin, PM, Team Leader, Member) |
| [Project Management SOP](docs/technical/project-management-sop.md) | HIRAIYA Operations | Standard operating procedure for project intake, execution, review, and closure |
| [QA & Security Audit Report](docs/technical/qa-security-report.md) | Supervisors / QA | Phase 8 security findings, remediations, and verification evidence |
| [Implementation Progress Log](docs/technical/implementation-progress.md) | Team / Supervisors | Complete phase-by-phase build history and verification baseline |

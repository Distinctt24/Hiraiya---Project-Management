# HIRAIYA – Database Documentation

## 1. Migration History

All schema objects are managed via sequential, reproducible SQL migrations in `supabase/migrations/`:

| Migration File | Purpose |
|----------------|---------|
| `202612150001_initial_schema.sql` | Creates non-exposed `private` schema, 7 custom enums, 8 `public` tables, check/unique constraints, 15 performance indexes, and least-privilege table grants (`anon` revoked; default `authenticated` grants revoked before explicit grants). |
| `202612150002_triggers_and_functions.sql` | Creates triggers and `private` PL/pgSQL functions for `updated_at`, `handle_new_user`, `completed_at`, milestone-project integrity, automatic project & milestone progress recalculation, and defense-in-depth privilege escalation guards. |
| `202612150003_rls_policies.sql` | Creates 7 private `SECURITY DEFINER` RLS helper functions, enables RLS on all 8 exposed tables, and defines least-privilege RLS policies (`TO authenticated`). |

---

## 2. Custom Enums (`public`)

- **`user_role`**: `admin`, `project_manager`, `team_leader`, `member`
- **`user_department`**: `management`, `project_management`, `engineering`, `design`, `operations`, `general`
- **`service_line`**: `digital_foundations`, `bespoke_experiences`, `business_software`, `automation_ai`, `design_brand`, `growth_support`
- **`project_status`**: `pending`, `ongoing`, `on_hold`, `completed`, `archived`
- **`milestone_status`**: `not_started`, `in_progress`, `completed`
- **`task_status`**: `todo`, `in_progress`, `review`, `completed`
- **`task_priority`**: `low`, `medium`, `high`, `urgent` *(UI label: Critical)*

---

## 3. Tables, Keys & Constraints

| Table | Primary Key | Foreign Keys | Key Constraints |
|-------|-------------|--------------|-----------------|
| **`public.profiles`** | `id uuid` | `id → auth.users(id) ON DELETE CASCADE` | `email UNIQUE`, `char_length(trim(full_name)) >= 2` |
| **`public.projects`** | `id uuid` | `created_by → profiles(id) ON DELETE RESTRICT` | `code UNIQUE` (`^[A-Z0-9][A-Z0-9-]{1,19}$`), `progress_percentage BETWEEN 0 AND 100`, `target_end_date >= start_date` |
| **`public.project_members`** | `id uuid` | `project_id → projects(id) CASCADE`, `user_id → profiles(id) CASCADE`, `assigned_by → profiles(id) SET NULL` | `UNIQUE (project_id, user_id)` |
| **`public.milestones`** | `id uuid` | `project_id → projects(id) CASCADE`, `created_by → profiles(id) RESTRICT` | `sort_order >= 0`, `progress_percentage BETWEEN 0 AND 100` |
| **`public.tasks`** | `id uuid` | `project_id → projects(id) CASCADE`, `milestone_id → milestones(id) SET NULL`, `assignee_id → profiles(id) SET NULL`, `created_by → profiles(id) RESTRICT` | `char_length(trim(title)) >= 2` |
| **`public.activity_logs`** | `id uuid` | `project_id → projects(id) CASCADE`, `actor_id → profiles(id) SET NULL` | `entity_type IN ('project','milestone','task','member','user')`; **immutable (no UPDATE/DELETE)** |
| **`public.task_comments`** | `id uuid` | `task_id → tasks(id) CASCADE`, `author_id → profiles(id) CASCADE` | `char_length(trim(body)) > 0` |
| **`public.notifications`** | `id uuid` | `recipient_id → profiles(id) CASCADE`, `actor_id → profiles(id) SET NULL`, `project_id → projects(id) CASCADE`, `task_id → tasks(id) CASCADE` | `type IN ('task_assigned','status_review','status_completed','comment_added')` |

---

## 4. Performance Indexes

- `idx_profiles_role_active` on `profiles(role, is_active)`
- `idx_projects_status`, `idx_projects_service_line`, `idx_projects_target_end_date`, `idx_projects_created_by`
- `idx_project_members_user` on `project_members(user_id, project_id)` & `idx_project_members_project`
- `idx_milestones_project_order` on `milestones(project_id, sort_order)`
- `idx_tasks_project_status`, `idx_tasks_milestone` (partial: `WHERE milestone_id IS NOT NULL`), `idx_tasks_assignee_status`, `idx_tasks_due_date_open` (partial: `WHERE status <> 'completed' AND due_date IS NOT NULL`)
- `idx_activity_logs_project_created` on `activity_logs(project_id, created_at DESC)` & `idx_activity_logs_actor`
- `idx_task_comments_task_created` on `task_comments(task_id, created_at ASC)`
- `idx_notifications_recipient_unread` (partial: `WHERE is_read = false`)

---

## 5. Triggers & Private Functions (`private` Schema)

All **16 functions** reside in the non-exposed `private` schema with `SET search_path = ''` and `anon_exec = false`:

### Trigger Functions (`auth_exec = false`)
- `private.set_updated_at()` — Maintains `updated_at` on `profiles`, `projects`, `milestones`, `tasks`, `task_comments`.
- `private.handle_new_user()` (`SECURITY DEFINER`) — Auto-creates `public.profiles` on `auth.users` insert; reads `role`/`department` strictly from admin-controlled `raw_app_meta_data` (never user-editable `raw_user_meta_data`).
- `private.set_completed_at()` — Stamps `completed_at = now()` on transition to `completed` and clears it to `NULL` if reopened.
- `private.validate_task_milestone()` — Rejects linking a task to a milestone from a different project.
- `private.handle_task_progress_change()` → `recalculate_project_progress()`, `recalculate_milestone_progress()` (`SECURITY DEFINER`) — Atomically updates `projects.progress_percentage`, `milestones.progress_percentage`, and `milestones.status` on any `tasks` insert, status/project/milestone update, or delete.
- `private.guard_profile_update()` (`SECURITY DEFINER`) — Prevents non-admins from changing `role`, `is_active`, or `email`.
- `private.guard_member_task_update()` (`SECURITY DEFINER`) — Restricts `member` task updates to `status` only and blocks transitioning to/from `completed`.

### Read-Only RLS Helper Functions (`SECURITY DEFINER`, `STABLE`, `auth_exec = true`)
- `private.current_user_role()`, `private.is_active_user()`, `private.is_admin()`, `private.is_admin_or_pm()`, `private.is_project_member(uuid)`, `private.is_project_leader(uuid)`, `private.can_access_task(uuid)`.

---

## 6. Grants & RLS Security Model

- **`anon` Role:** `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;`
- **`authenticated` Role:**
  - `projects`, `project_members`, `milestones`, `tasks`, `task_comments`, `notifications`: `SELECT, INSERT, UPDATE, DELETE` (gated by RLS).
  - `profiles`: `SELECT, UPDATE` only (hard `DELETE` revoked; deactivate via `is_active = false`).
  - `activity_logs`: `SELECT, INSERT` only (`UPDATE` and `DELETE` revoked; immutable audit trail).
- **RLS:** Enabled on all 8 tables using `TO authenticated`, `(SELECT auth.uid())`, and both `USING` and `WITH CHECK` on every `UPDATE` policy.

---

## 7. Backup & Recovery Summary

See [Production Deployment & Recovery Guide](deployment-and-recovery.md) for full `pg_dump` / Supabase Point-in-Time Recovery (PITR) and rollback procedures.

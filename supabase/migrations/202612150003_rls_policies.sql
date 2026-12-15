-- ============================================================================
-- HIRAIYA Project Management & Delivery Tracking System
-- Migration 0003: Private RLS Helper Functions & Row Level Security Policies
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Private RLS Helper Functions (non-exposed schema, SECURITY DEFINER)
-- Avoids recursive RLS queries while keeping helper functions off the public API.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid())
    AND p.is_active = true;
$$;

CREATE OR REPLACE FUNCTION private.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.current_user_role() = 'admin'::public.user_role;
$$;

CREATE OR REPLACE FUNCTION private.is_admin_or_pm()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.current_user_role() IN (
    'admin'::public.user_role,
    'project_manager'::public.user_role
  );
$$;

CREATE OR REPLACE FUNCTION private.is_project_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.is_active_user() AND EXISTS (
    SELECT 1
    FROM public.project_members pm
    WHERE pm.project_id = p_project_id
      AND pm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION private.is_project_leader(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.current_user_role() = 'team_leader'::public.user_role
    AND private.is_project_member(p_project_id);
$$;

CREATE OR REPLACE FUNCTION private.can_access_task(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tasks t
    WHERE t.id = p_task_id
      AND (
        private.is_admin_or_pm()
        OR private.is_project_member(t.project_id)
      )
  );
$$;

-- Restrict helper function execution strictly to authenticated sessions.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  private.current_user_role(),
  private.is_active_user(),
  private.is_admin(),
  private.is_admin_or_pm(),
  private.is_project_member(uuid),
  private.is_project_leader(uuid),
  private.can_access_task(uuid)
TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Enable RLS on Every Exposed Table
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. Policies: profiles
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    private.is_active_user()
    AND (is_active = true OR private.is_admin() OR id = (SELECT auth.uid()))
  );

CREATE POLICY "profiles_update_self_or_admin"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    private.is_active_user()
    AND (id = (SELECT auth.uid()) OR private.is_admin())
  )
  WITH CHECK (
    private.is_active_user()
    AND (id = (SELECT auth.uid()) OR private.is_admin())
  );

-- Note: INSERT is handled via auth.users trigger / service_role only.
-- DELETE is intentionally denied (deactivate via is_active = false).

-- ----------------------------------------------------------------------------
-- 4. Policies: projects
-- ----------------------------------------------------------------------------
CREATE POLICY "projects_select_authorized"
  ON public.projects
  FOR SELECT
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_member(id)
  );

CREATE POLICY "projects_insert_admin_or_pm"
  ON public.projects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_admin_or_pm()
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY "projects_update_admin_or_pm"
  ON public.projects
  FOR UPDATE
  TO authenticated
  USING (private.is_admin_or_pm())
  WITH CHECK (private.is_admin_or_pm());

CREATE POLICY "projects_delete_admin_only"
  ON public.projects
  FOR DELETE
  TO authenticated
  USING (private.is_admin());

-- ----------------------------------------------------------------------------
-- 5. Policies: project_members
-- ----------------------------------------------------------------------------
CREATE POLICY "project_members_select_authorized"
  ON public.project_members
  FOR SELECT
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_member(project_id)
  );

CREATE POLICY "project_members_insert_authorized"
  ON public.project_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

CREATE POLICY "project_members_update_authorized"
  ON public.project_members
  FOR UPDATE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  )
  WITH CHECK (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

CREATE POLICY "project_members_delete_authorized"
  ON public.project_members
  FOR DELETE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

-- ----------------------------------------------------------------------------
-- 6. Policies: milestones
-- ----------------------------------------------------------------------------
CREATE POLICY "milestones_select_authorized"
  ON public.milestones
  FOR SELECT
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_member(project_id)
  );

CREATE POLICY "milestones_insert_authorized"
  ON public.milestones
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (private.is_admin_or_pm() OR private.is_project_leader(project_id))
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY "milestones_update_authorized"
  ON public.milestones
  FOR UPDATE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  )
  WITH CHECK (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

CREATE POLICY "milestones_delete_authorized"
  ON public.milestones
  FOR DELETE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

-- ----------------------------------------------------------------------------
-- 7. Policies: tasks
-- ----------------------------------------------------------------------------
CREATE POLICY "tasks_select_authorized"
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_member(project_id)
  );

CREATE POLICY "tasks_insert_authorized"
  ON public.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (private.is_admin_or_pm() OR private.is_project_leader(project_id))
    AND created_by = (SELECT auth.uid())
  );

CREATE POLICY "tasks_update_authorized"
  ON public.tasks
  FOR UPDATE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
    OR (
      private.is_project_member(project_id)
      AND assignee_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
    OR (
      private.is_project_member(project_id)
      AND assignee_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "tasks_delete_authorized"
  ON public.tasks
  FOR DELETE
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR private.is_project_leader(project_id)
  );

-- ----------------------------------------------------------------------------
-- 8. Policies: activity_logs (Append-only / Immutable)
-- ----------------------------------------------------------------------------
CREATE POLICY "activity_logs_select_authorized"
  ON public.activity_logs
  FOR SELECT
  TO authenticated
  USING (
    private.is_admin_or_pm()
    OR (project_id IS NOT NULL AND private.is_project_member(project_id))
  );

CREATE POLICY "activity_logs_insert_authorized"
  ON public.activity_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_active_user()
    AND actor_id = (SELECT auth.uid())
    AND (
      private.is_admin_or_pm()
      OR (project_id IS NOT NULL AND private.is_project_member(project_id))
    )
  );

-- UPDATE and DELETE are intentionally omitted so audit logs remain immutable.

-- ----------------------------------------------------------------------------
-- 9. Policies: task_comments
-- ----------------------------------------------------------------------------
CREATE POLICY "task_comments_select_authorized"
  ON public.task_comments
  FOR SELECT
  TO authenticated
  USING (private.can_access_task(task_id));

CREATE POLICY "task_comments_insert_authorized"
  ON public.task_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.can_access_task(task_id)
    AND author_id = (SELECT auth.uid())
  );

CREATE POLICY "task_comments_update_author_only"
  ON public.task_comments
  FOR UPDATE
  TO authenticated
  USING (
    private.is_active_user()
    AND author_id = (SELECT auth.uid())
  )
  WITH CHECK (
    private.is_active_user()
    AND author_id = (SELECT auth.uid())
  );

CREATE POLICY "task_comments_delete_author_or_admin"
  ON public.task_comments
  FOR DELETE
  TO authenticated
  USING (
    private.is_active_user()
    AND (author_id = (SELECT auth.uid()) OR private.is_admin())
  );

-- ----------------------------------------------------------------------------
-- 10. Policies: notifications
-- ----------------------------------------------------------------------------
CREATE POLICY "notifications_select_recipient_only"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (
    private.is_active_user()
    AND recipient_id = (SELECT auth.uid())
  );

CREATE POLICY "notifications_insert_authorized"
  ON public.notifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_active_user()
    AND actor_id = (SELECT auth.uid())
    AND (
      project_id IS NULL
      OR private.is_admin_or_pm()
      OR private.is_project_member(project_id)
    )
  );

CREATE POLICY "notifications_update_recipient_only"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (
    private.is_active_user()
    AND recipient_id = (SELECT auth.uid())
  )
  WITH CHECK (
    private.is_active_user()
    AND recipient_id = (SELECT auth.uid())
  );

CREATE POLICY "notifications_delete_recipient_only"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (
    private.is_active_user()
    AND recipient_id = (SELECT auth.uid())
  );

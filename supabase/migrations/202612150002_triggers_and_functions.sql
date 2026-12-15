-- ============================================================================
-- HIRAIYA Project Management & Delivery Tracking System
-- Migration 0002: Triggers, Automatic Progress Calculation & Security Guards
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Automatic updated_at Timestamp
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_milestones_updated_at
  BEFORE UPDATE ON public.milestones
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

CREATE TRIGGER trg_task_comments_updated_at
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Automatic Profile Creation on auth.users Insert
-- SECURITY NOTE: Reads role ONLY from raw_app_meta_data (admin-controlled),
-- never from user-editable raw_user_meta_data, preventing self-escalation.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role public.user_role := 'member';
  v_department public.user_department := 'general';
  v_full_name text;
  v_app_role text;
  v_app_dept text;
BEGIN
  v_app_role := NEW.raw_app_meta_data ->> 'role';
  IF v_app_role IN ('admin', 'project_manager', 'team_leader', 'member') THEN
    v_role := v_app_role::public.user_role;
  END IF;

  v_app_dept := NEW.raw_app_meta_data ->> 'department';
  IF v_app_dept IN ('management', 'project_management', 'engineering', 'design', 'operations', 'general') THEN
    v_department := v_app_dept::public.user_department;
  END IF;

  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'HIRAIYA Member'
  );

  INSERT INTO public.profiles (id, email, full_name, role, department)
  VALUES (NEW.id, NEW.email, v_full_name, v_role, v_department)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auth_users_create_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.handle_new_user();

-- ----------------------------------------------------------------------------
-- 3. Automatic completed_at Stamping on Tasks & Projects
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.set_completed_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status::text = 'completed' AND (TG_OP = 'INSERT' OR OLD.status::text <> 'completed') THEN
    NEW.completed_at = now();
  ELSIF NEW.status::text <> 'completed' THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_projects_completed_at
  BEFORE INSERT OR UPDATE OF status ON public.projects
  FOR EACH ROW EXECUTE FUNCTION private.set_completed_at();

CREATE TRIGGER trg_tasks_completed_at
  BEFORE INSERT OR UPDATE OF status ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.set_completed_at();

-- ----------------------------------------------------------------------------
-- 4. Milestone-Project Integrity Check on Tasks
-- Ensures a task's milestone_id always belongs to the same project_id.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.validate_task_milestone()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_milestone_project uuid;
BEGIN
  IF NEW.milestone_id IS NOT NULL THEN
    SELECT m.project_id INTO v_milestone_project
    FROM public.milestones m
    WHERE m.id = NEW.milestone_id;

    IF v_milestone_project IS NULL OR v_milestone_project <> NEW.project_id THEN
      RAISE EXCEPTION 'Milestone must belong to the same project as the task.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_validate_milestone
  BEFORE INSERT OR UPDATE OF project_id, milestone_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.validate_task_milestone();

-- ----------------------------------------------------------------------------
-- 5. Automatic Project & Milestone Progress Recalculation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.recalculate_project_progress(p_project_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total integer;
  v_completed integer;
  v_pct smallint;
BEGIN
  IF p_project_id IS NULL THEN
    RETURN;
  END IF;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'completed')
  INTO v_total, v_completed
  FROM public.tasks
  WHERE project_id = p_project_id;

  v_pct := CASE
    WHEN v_total = 0 THEN 0
    ELSE ROUND((v_completed::numeric / v_total::numeric) * 100)::smallint
  END;

  UPDATE public.projects
  SET progress_percentage = v_pct
  WHERE id = p_project_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.recalculate_milestone_progress(p_milestone_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total integer;
  v_completed integer;
  v_pct smallint;
  v_status public.milestone_status;
BEGIN
  IF p_milestone_id IS NULL THEN
    RETURN;
  END IF;

  SELECT
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'completed')
  INTO v_total, v_completed
  FROM public.tasks
  WHERE milestone_id = p_milestone_id;

  v_pct := CASE
    WHEN v_total = 0 THEN 0
    ELSE ROUND((v_completed::numeric / v_total::numeric) * 100)::smallint
  END;

  v_status := CASE
    WHEN v_total = 0 THEN 'not_started'::public.milestone_status
    WHEN v_completed = v_total THEN 'completed'::public.milestone_status
    WHEN v_completed > 0 OR EXISTS (
      SELECT 1 FROM public.tasks
      WHERE milestone_id = p_milestone_id AND status IN ('in_progress', 'review')
    ) THEN 'in_progress'::public.milestone_status
    ELSE 'not_started'::public.milestone_status
  END;

  UPDATE public.milestones
  SET progress_percentage = v_pct,
      status = v_status
  WHERE id = p_milestone_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.handle_task_progress_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM private.recalculate_project_progress(OLD.project_id);
    PERFORM private.recalculate_milestone_progress(OLD.milestone_id);
    RETURN OLD;
  END IF;

  PERFORM private.recalculate_project_progress(NEW.project_id);
  PERFORM private.recalculate_milestone_progress(NEW.milestone_id);

  IF TG_OP = 'UPDATE' THEN
    IF OLD.project_id IS DISTINCT FROM NEW.project_id THEN
      PERFORM private.recalculate_project_progress(OLD.project_id);
    END IF;
    IF OLD.milestone_id IS DISTINCT FROM NEW.milestone_id THEN
      PERFORM private.recalculate_milestone_progress(OLD.milestone_id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_recalculate_progress
  AFTER INSERT OR UPDATE OF status, project_id, milestone_id OR DELETE
  ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.handle_task_progress_change();

-- ----------------------------------------------------------------------------
-- 6. Privilege Escalation Guards (Defense-in-Depth Triggers)
-- ----------------------------------------------------------------------------

-- Prevent non-admin users from altering their own role, active status, or email.
CREATE OR REPLACE FUNCTION private.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_role public.user_role;
BEGIN
  -- Allow service_role / postgres migrations (where auth.uid() is NULL)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role IS DISTINCT FROM 'admin'::public.user_role THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Only administrators can change role, active status, or email.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_guard_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION private.guard_profile_update();

-- Enforce that standard `member` users can only transition status on their assigned
-- tasks up to `review` (not directly to `completed`) and cannot alter other fields.
CREATE OR REPLACE FUNCTION private.guard_member_task_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_caller_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_caller_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_caller_role = 'member'::public.user_role THEN
    IF NEW.project_id IS DISTINCT FROM OLD.project_id
       OR NEW.milestone_id IS DISTINCT FROM OLD.milestone_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.priority IS DISTINCT FROM OLD.priority
       OR NEW.assignee_id IS DISTINCT FROM OLD.assignee_id
       OR NEW.due_date IS DISTINCT FROM OLD.due_date
       OR NEW.created_by IS DISTINCT FROM OLD.created_by THEN
      RAISE EXCEPTION 'Team members can only update task status on their assigned tasks.';
    END IF;

    IF NEW.status = 'completed'::public.task_status
       AND OLD.status <> 'completed'::public.task_status THEN
      RAISE EXCEPTION 'Only Team Leaders, Project Managers, or Administrators can mark tasks as Completed.';
    END IF;

    IF OLD.status = 'completed'::public.task_status
       AND NEW.status <> 'completed'::public.task_status THEN
      RAISE EXCEPTION 'Only Team Leaders, Project Managers, or Administrators can reopen completed tasks.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_guard_member_update
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION private.guard_member_task_update();

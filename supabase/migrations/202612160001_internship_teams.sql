-- ============================================================================
-- HIRAIYA Project Management & Delivery Tracking System
-- Migration 0004: Official Internship Team Structure (5 Teams)
-- ============================================================================

-- 1. Official 5-Team Enum (strictly separate from user_role & user_department)
CREATE TYPE public.internship_team AS ENUM (
  'kizuna',
  'kaizen',
  'hikari',
  'takumi',
  'mirai'
);

-- 2. Nullable team assignment on profiles (existing users remain safely NULL / Unassigned)
ALTER TABLE public.profiles
  ADD COLUMN team public.internship_team DEFAULT NULL;

CREATE INDEX idx_profiles_team_active
  ON public.profiles(team, is_active)
  WHERE team IS NOT NULL;

-- 3. Multi-team assignment metadata on projects
-- SECURITY NOTE: Project & task access continues to be enforced strictly via
-- public.project_members (private.is_project_member). assigned_teams never grants access.
ALTER TABLE public.projects
  ADD COLUMN assigned_teams public.internship_team[] NOT NULL DEFAULT '{}';

-- 4. Extend profile creation trigger to accept admin-controlled app_metadata.team
-- Preserves exact Migration 0002 behavior for role, department, full_name, and ON CONFLICT.
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role public.user_role := 'member';
  v_department public.user_department := 'general';
  v_team public.internship_team := NULL;
  v_full_name text;
  v_app_role text;
  v_app_dept text;
  v_app_team text;
BEGIN
  v_app_role := NEW.raw_app_meta_data ->> 'role';
  IF v_app_role IN ('admin', 'project_manager', 'team_leader', 'member') THEN
    v_role := v_app_role::public.user_role;
  END IF;

  v_app_dept := NEW.raw_app_meta_data ->> 'department';
  IF v_app_dept IN ('management', 'project_management', 'engineering', 'design', 'operations', 'general') THEN
    v_department := v_app_dept::public.user_department;
  END IF;

  v_app_team := NEW.raw_app_meta_data ->> 'team';
  IF v_app_team IN ('kizuna', 'kaizen', 'hikari', 'takumi', 'mirai') THEN
    v_team := v_app_team::public.internship_team;
  END IF;

  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'HIRAIYA Member'
  );

  INSERT INTO public.profiles (id, email, full_name, role, department, team)
  VALUES (NEW.id, NEW.email, v_full_name, v_role, v_department, v_team)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 5. Extend defense-in-depth trigger: only Administrators may change profile.team
-- Preserves exact Migration 0002 guards for role, is_active, and email.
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
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.team IS DISTINCT FROM OLD.team THEN
      RAISE EXCEPTION 'Only administrators can change role, active status, email, or team.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

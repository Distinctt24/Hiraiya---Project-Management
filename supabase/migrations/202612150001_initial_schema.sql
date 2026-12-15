-- ============================================================================
-- HIRAIYA Project Management & Delivery Tracking System
-- Migration 0001: Initial Schema, Enums, Tables, Constraints & Indexes
-- ============================================================================

-- Dedicated private schema for internal SECURITY DEFINER helper functions.
-- Keeps privileged helpers out of the exposed `public` Data API schema.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- ----------------------------------------------------------------------------
-- 1. Custom Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.user_role AS ENUM (
  'admin',
  'project_manager',
  'team_leader',
  'member'
);

CREATE TYPE public.user_department AS ENUM (
  'management',
  'project_management',
  'engineering',
  'design',
  'operations',
  'general'
);

CREATE TYPE public.service_line AS ENUM (
  'digital_foundations',
  'bespoke_experiences',
  'business_software',
  'automation_ai',
  'design_brand',
  'growth_support'
);

CREATE TYPE public.project_status AS ENUM (
  'pending',
  'ongoing',
  'on_hold',
  'completed',
  'archived'
);

CREATE TYPE public.milestone_status AS ENUM (
  'not_started',
  'in_progress',
  'completed'
);

CREATE TYPE public.task_status AS ENUM (
  'todo',
  'in_progress',
  'review',
  'completed'
);

CREATE TYPE public.task_priority AS ENUM (
  'low',
  'medium',
  'high',
  'urgent'
);

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- 2.1 User Profiles (1:1 with auth.users)
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  role public.user_role NOT NULL DEFAULT 'member',
  department public.user_department NOT NULL DEFAULT 'general',
  job_title text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.2 Projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9][A-Z0-9-]{1,19}$'),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  description text,
  objectives text,
  service_line public.service_line NOT NULL,
  status public.project_status NOT NULL DEFAULT 'pending',
  start_date date,
  target_end_date date,
  completed_at timestamptz,
  progress_percentage smallint NOT NULL DEFAULT 0
    CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT projects_valid_date_range CHECK (
    target_end_date IS NULL OR start_date IS NULL OR target_end_date >= start_date
  )
);

-- 2.3 Project Members (Team Assignment)
CREATE TABLE public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_lead boolean NOT NULL DEFAULT false,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_members_unique_assignment UNIQUE (project_id, user_id)
);

-- 2.4 Milestones (Delivery Phases)
CREATE TABLE public.milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text,
  status public.milestone_status NOT NULL DEFAULT 'not_started',
  due_date date,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  progress_percentage smallint NOT NULL DEFAULT 0
    CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.5 Tasks
CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_id uuid REFERENCES public.milestones(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(trim(title)) >= 2),
  description text,
  status public.task_status NOT NULL DEFAULT 'todo',
  priority public.task_priority NOT NULL DEFAULT 'medium',
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  completed_at timestamptz,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.6 Activity Logs (Immutable Audit Trail)
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (
    entity_type IN ('project', 'milestone', 'task', 'member', 'user')
  ),
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (char_length(trim(action)) >= 2),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2.7 Task Comments (Lightweight Handoff Notes)
CREATE TABLE public.task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2.8 In-App Notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (
    type IN ('task_assigned', 'status_review', 'status_completed', 'comment_added')
  ),
  message text NOT NULL CHECK (char_length(trim(message)) > 0),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. Performance Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_profiles_role_active ON public.profiles(role, is_active);

CREATE INDEX idx_projects_status ON public.projects(status);
CREATE INDEX idx_projects_service_line ON public.projects(service_line);
CREATE INDEX idx_projects_target_end_date ON public.projects(target_end_date);
CREATE INDEX idx_projects_created_by ON public.projects(created_by);

CREATE INDEX idx_project_members_user ON public.project_members(user_id, project_id);
CREATE INDEX idx_project_members_project ON public.project_members(project_id);

CREATE INDEX idx_milestones_project_order ON public.milestones(project_id, sort_order);

CREATE INDEX idx_tasks_project_status ON public.tasks(project_id, status);
CREATE INDEX idx_tasks_milestone ON public.tasks(milestone_id) WHERE milestone_id IS NOT NULL;
CREATE INDEX idx_tasks_assignee_status ON public.tasks(assignee_id, status);
CREATE INDEX idx_tasks_due_date_open ON public.tasks(due_date)
  WHERE status <> 'completed' AND due_date IS NOT NULL;

CREATE INDEX idx_activity_logs_project_created ON public.activity_logs(project_id, created_at DESC);
CREATE INDEX idx_activity_logs_actor ON public.activity_logs(actor_id, created_at DESC);

CREATE INDEX idx_task_comments_task_created ON public.task_comments(task_id, created_at ASC);

CREATE INDEX idx_notifications_recipient_unread
  ON public.notifications(recipient_id, created_at DESC)
  WHERE is_read = false;

-- ----------------------------------------------------------------------------
-- 4. Table-Level Grants (Deny anon; allow authenticated subject to RLS)
-- Explicitly revoke default privileges on immutable / soft-delete tables.
-- ----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.projects,
  public.project_members,
  public.milestones,
  public.tasks,
  public.task_comments,
  public.notifications
TO authenticated;

-- Profiles cannot be hard-deleted (soft-deactivate via is_active = false)
GRANT SELECT, UPDATE ON public.profiles TO authenticated;

-- Activity logs are strictly append-only; no UPDATE or DELETE grants.
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;

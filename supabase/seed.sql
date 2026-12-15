-- ============================================================================
-- HIRAIYA Project Management & Delivery Tracking System
-- Local Development & Demo Seed Data
--
-- WARNING: FOR LOCAL DEVELOPMENT / STAGING ONLY.
-- Do NOT run this file against a production Supabase instance.
-- Default local dev password for seeded accounts: HiraiyaDev!2026
-- ============================================================================

DO $$
DECLARE
  v_admin_id      uuid := '11111111-1111-4111-8111-111111111101';
  v_pm_id         uuid := '11111111-1111-4111-8111-111111111102';
  v_lead_id       uuid := '11111111-1111-4111-8111-111111111103';
  v_dev_id        uuid := '11111111-1111-4111-8111-111111111104';
  v_designer_id   uuid := '11111111-1111-4111-8111-111111111105';

  v_proj_ops_id   uuid := '22222222-2222-4222-8222-222222222201';
  v_proj_web_id   uuid := '22222222-2222-4222-8222-222222222202';
  v_proj_ai_id    uuid := '22222222-2222-4222-8222-222222222203';

  v_ms_ops_1      uuid := '33333333-3333-4333-8333-333333333301';
  v_ms_ops_2      uuid := '33333333-3333-4333-8333-333333333302';
  v_ms_web_1      uuid := '33333333-3333-4333-8333-333333333303';
  v_ms_ai_1       uuid := '33333333-3333-4333-8333-333333333304';

  v_task_1        uuid := '44444444-4444-4444-8444-444444444401';
  v_task_2        uuid := '44444444-4444-4444-8444-444444444402';
  v_task_3        uuid := '44444444-4444-4444-8444-444444444403';
  v_task_4        uuid := '44444444-4444-4444-8444-444444444404';
  v_task_5        uuid := '44444444-4444-4444-8444-444444444405';
  v_task_6        uuid := '44444444-4444-4444-8444-444444444406';
BEGIN
  -- Production safety guard: refuse to seed if explicitly marked production
  IF current_setting('app.environment', true) = 'production' THEN
    RAISE EXCEPTION 'Refusing to execute development seed.sql in production environment.';
  END IF;

  -- --------------------------------------------------------------------------
  -- 1. Seed Auth Users (triggers automatically create public.profiles rows)
  -- GoTrue requires empty strings (not NULL) on token columns and matching
  -- auth.identities rows for email/password sign-in.
  -- --------------------------------------------------------------------------
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  ) VALUES
    (
      v_admin_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'admin@hiraiya.local', crypt('HiraiyaDev!2026', gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"admin","department":"management"}'::jsonb,
      '{"full_name":"John Emmanuel Cruz"}'::jsonb, now(), now()
    ),
    (
      v_pm_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'pm@hiraiya.local', crypt('HiraiyaDev!2026', gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"project_manager","department":"project_management"}'::jsonb,
      '{"full_name":"Elena Reyes"}'::jsonb, now(), now()
    ),
    (
      v_lead_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'lead@hiraiya.local', crypt('HiraiyaDev!2026', gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"team_leader","department":"engineering"}'::jsonb,
      '{"full_name":"John Timothy Tenido"}'::jsonb, now(), now()
    ),
    (
      v_dev_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'dev@hiraiya.local', crypt('HiraiyaDev!2026', gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"member","department":"engineering"}'::jsonb,
      '{"full_name":"Marco Santos"}'::jsonb, now(), now()
    ),
    (
      v_designer_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      'design@hiraiya.local', crypt('HiraiyaDev!2026', gen_salt('bf')), now(),
      '', '', '', '',
      '{"provider":"email","providers":["email"],"role":"member","department":"design"}'::jsonb,
      '{"full_name":"John Christian Lagarde"}'::jsonb, now(), now()
    )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES
    (v_admin_id, v_admin_id, v_admin_id::text, jsonb_build_object('sub', v_admin_id::text, 'email', 'admin@hiraiya.local'), 'email', now(), now(), now()),
    (v_pm_id, v_pm_id, v_pm_id::text, jsonb_build_object('sub', v_pm_id::text, 'email', 'pm@hiraiya.local'), 'email', now(), now(), now()),
    (v_lead_id, v_lead_id, v_lead_id::text, jsonb_build_object('sub', v_lead_id::text, 'email', 'lead@hiraiya.local'), 'email', now(), now(), now()),
    (v_dev_id, v_dev_id, v_dev_id::text, jsonb_build_object('sub', v_dev_id::text, 'email', 'dev@hiraiya.local'), 'email', now(), now(), now()),
    (v_designer_id, v_designer_id, v_designer_id::text, jsonb_build_object('sub', v_designer_id::text, 'email', 'design@hiraiya.local'), 'email', now(), now(), now())
  ON CONFLICT (provider_id, provider) DO NOTHING;

  -- Ensure job titles are populated on seeded profiles
  UPDATE public.profiles SET job_title = 'Operations Supervisor' WHERE id = v_admin_id;
  UPDATE public.profiles SET job_title = 'Project Manager' WHERE id = v_pm_id;
  UPDATE public.profiles SET job_title = 'Full-Stack Team Leader' WHERE id = v_lead_id;
  UPDATE public.profiles SET job_title = 'Software Developer' WHERE id = v_dev_id;
  UPDATE public.profiles SET job_title = 'UI/UX Designer' WHERE id = v_designer_id;

  -- --------------------------------------------------------------------------
  -- 2. Seed Projects across HIRAIYA Service Lines
  -- --------------------------------------------------------------------------
  INSERT INTO public.projects (
    id, code, name, description, objectives, service_line, status,
    start_date, target_end_date, created_by
  ) VALUES
    (
      v_proj_ops_id, 'HIR-001',
      'Internal Delivery Tracking Platform',
      'Centralized project management and delivery tracking web application for internal operations.',
      'Standardize project registration, task ownership, milestone monitoring, and delivery analytics.',
      'business_software', 'ongoing',
      CURRENT_DATE - 14, CURRENT_DATE + 28, v_pm_id
    ),
    (
      v_proj_web_id, 'HIR-002',
      'Metro Retail Digital Storefront',
      'Ready-to-launch corporate website and product showcase tailored for a growing Philippine SME.',
      'Deliver responsive marketing site with clear conversion pathways and brand-aligned visuals.',
      'digital_foundations', 'ongoing',
      CURRENT_DATE - 7, CURRENT_DATE + 18, v_pm_id
    ),
    (
      v_proj_ai_id, 'HIR-003',
      'Client Intake Workflow Automation',
      'Automated lead routing and inquiry triage workflow for internal operations.',
      'Reduce manual triage turnaround time by 60% with structured intake automation.',
      'automation_ai', 'pending',
      CURRENT_DATE + 5, CURRENT_DATE + 35, v_admin_id
    )
  ON CONFLICT (id) DO NOTHING;

  -- --------------------------------------------------------------------------
  -- 3. Assign Project Team Members
  -- --------------------------------------------------------------------------
  INSERT INTO public.project_members (project_id, user_id, is_lead, assigned_by) VALUES
    (v_proj_ops_id, v_lead_id, true, v_pm_id),
    (v_proj_ops_id, v_dev_id, false, v_pm_id),
    (v_proj_ops_id, v_designer_id, false, v_pm_id),
    (v_proj_web_id, v_lead_id, true, v_pm_id),
    (v_proj_web_id, v_designer_id, false, v_pm_id),
    (v_proj_ai_id, v_dev_id, false, v_admin_id)
  ON CONFLICT (project_id, user_id) DO NOTHING;

  -- --------------------------------------------------------------------------
  -- 4. Seed Milestones
  -- --------------------------------------------------------------------------
  INSERT INTO public.milestones (id, project_id, title, description, due_date, sort_order, created_by) VALUES
    (v_ms_ops_1, v_proj_ops_id, 'Phase 1: Foundation & Database', 'Core Next.js architecture, brand system, PostgreSQL schema, and RLS.', CURRENT_DATE - 2, 1, v_pm_id),
    (v_ms_ops_2, v_proj_ops_id, 'Phase 2: Core Delivery Modules', 'Dashboard, project registration, task tracking, and deadline monitoring.', CURRENT_DATE + 14, 2, v_pm_id),
    (v_ms_web_1, v_proj_web_id, 'Design & Wireframes', 'Homepage, service catalog, and mobile responsive layouts.', CURRENT_DATE + 4, 1, v_pm_id),
    (v_ms_ai_1,  v_proj_ai_id,  'Discovery & Process Mapping', 'Audit existing inquiry channels and document workflow triggers.', CURRENT_DATE + 12, 1, v_admin_id)
  ON CONFLICT (id) DO NOTHING;

  -- --------------------------------------------------------------------------
  -- 5. Seed Tasks (triggers auto-calculate project & milestone progress)
  -- --------------------------------------------------------------------------
  INSERT INTO public.tasks (
    id, project_id, milestone_id, title, description, status, priority,
    assignee_id, due_date, created_by
  ) VALUES
    (
      v_task_1, v_proj_ops_id, v_ms_ops_1,
      'Configure HIRAIYA brand tokens and SVG assets',
      'Implement Deep Slate, Future Orange, Warm Cream tokens and official SVG wordmarks.',
      'completed', 'high', v_designer_id, CURRENT_DATE - 5, v_lead_id
    ),
    (
      v_task_2, v_proj_ops_id, v_ms_ops_1,
      'Implement PostgreSQL schema and RLS policies',
      'Create versioned SQL migrations with role-based access control and progress triggers.',
      'completed', 'urgent', v_dev_id, CURRENT_DATE - 2, v_lead_id
    ),
    (
      v_task_3, v_proj_ops_id, v_ms_ops_2,
      'Build Project Dashboard KPI overview',
      'Display ongoing, pending, and completed projects with live progress bars.',
      'review', 'high', v_designer_id, CURRENT_DATE + 2, v_lead_id
    ),
    (
      v_task_4, v_proj_ops_id, v_ms_ops_2,
      'Implement deadline & overdue task filtering',
      'Surface overdue items first and highlight tasks due within 7 days.',
      'in_progress', 'medium', v_dev_id, CURRENT_DATE - 1, v_lead_id
    ),
    (
      v_task_5, v_proj_web_id, v_ms_web_1,
      'Design responsive homepage wireframe',
      'Prepare desktop and mobile wireframes aligned with brand guidelines.',
      'in_progress', 'high', v_designer_id, CURRENT_DATE + 3, v_lead_id
    ),
    (
      v_task_6, v_proj_ai_id, v_ms_ai_1,
      'Document current intake form fields',
      'List all required lead qualification fields for operations handoff.',
      'todo', 'low', v_dev_id, CURRENT_DATE + 10, v_admin_id
    )
  ON CONFLICT (id) DO NOTHING;

  -- --------------------------------------------------------------------------
  -- 6. Seed Activity Logs & Sample Review Comment
  -- --------------------------------------------------------------------------
  INSERT INTO public.activity_logs (project_id, entity_type, entity_id, action, actor_id, metadata) VALUES
    (v_proj_ops_id, 'project', v_proj_ops_id, 'created', v_pm_id, '{"code":"HIR-001","name":"Internal Delivery Tracking Platform"}'::jsonb),
    (v_proj_ops_id, 'task', v_task_3, 'status_changed', v_designer_id, '{"from":"in_progress","to":"review","title":"Build Project Dashboard KPI overview"}'::jsonb),
    (v_proj_web_id, 'project', v_proj_web_id, 'created', v_pm_id, '{"code":"HIR-002","name":"Metro Retail Digital Storefront"}'::jsonb);

  INSERT INTO public.task_comments (task_id, author_id, body) VALUES
    (v_task_3, v_designer_id, 'Dashboard KPI layout is ready for Team Leader review on desktop and mobile breakpoints.');
END $$;

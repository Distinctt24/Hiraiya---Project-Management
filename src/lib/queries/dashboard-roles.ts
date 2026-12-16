import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getNotificationsList, type EnrichedNotification } from "@/lib/queries/collaboration";
import type { DashboardActivityItem, DashboardProjectItem } from "@/lib/queries/dashboard";
import {
  attachProjectTaskCounts,
  computeAdminOrgSummary,
  computeMemberPersonalSummary,
  computePmOperationsSummary,
  computeTeamLeaderExecutionSummary,
  type AdminOrgComputation,
  type MemberPersonalComputation,
  type PmOperationsComputation,
  type TeamLeaderExecutionComputation,
} from "@/lib/utils/role-dashboard-engine";
import type { ProjectRow } from "@/types/database";
import type { InternshipTeam } from "@/types/domain";

export interface AdminDashboardData extends AdminOrgComputation {
  projects: DashboardProjectItem[];
  recentActivity: DashboardActivityItem[];
}

export interface PmDashboardData extends PmOperationsComputation {
  projects: DashboardProjectItem[];
  recentActivity: DashboardActivityItem[];
}

export interface TeamLeaderDashboardData extends TeamLeaderExecutionComputation {
  projects: DashboardProjectItem[];
  recentActivity: DashboardActivityItem[];
}

export interface MemberDashboardData extends MemberPersonalComputation {
  notifications: EnrichedNotification[];
  recentActivity: DashboardActivityItem[];
}

function mapRecentActivity(
  rawActivity: {
    id: string;
    project_id: string | null;
    entity_type: string;
    action: string;
    actor_id: string | null;
    metadata: unknown;
    created_at: string;
  }[],
  profileNameMap: Map<string, string>,
  projectMap: Map<string, Pick<ProjectRow, "id" | "code">>
): DashboardActivityItem[] {
  return rawActivity.map((entry) => {
    const project = entry.project_id ? projectMap.get(entry.project_id) : undefined;
    const meta =
      entry.metadata && typeof entry.metadata === "object" && !Array.isArray(entry.metadata)
        ? (entry.metadata as Record<string, unknown>)
        : {};
    return {
      id: entry.id,
      entity_type: entry.entity_type,
      action: entry.action,
      created_at: entry.created_at,
      actor_name: entry.actor_id ? (profileNameMap.get(entry.actor_id) ?? "Team Member") : "System",
      project_code: project?.code ?? null,
      metadata: meta,
    };
  });
}

/**
 * Fetches RLS-scoped Organization Control Center data for Admin.
 * Uses authenticated server client only (never service-role).
 */
export async function getAdminDashboardData(): Promise<AdminDashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const [projectsRes, tasksRes, profilesRes, activityRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, project_id, milestone_id, title, status, priority, assignee_id, due_date, completed_at, created_at"),
    supabase.from("profiles").select("id, full_name, role, department, team, is_active"),
    supabase
      .from("activity_logs")
      .select("id, project_id, entity_type, action, actor_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const activeProjectIds = new Set(rawProjects.map((p) => p.id));
  const rawTasks = (tasksRes.data ?? []).filter((t) => activeProjectIds.has(t.project_id));
  const rawProfiles = profilesRes.data ?? [];
  const rawActivity = activityRes.data ?? [];

  const profileNameMap = new Map(rawProfiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(rawProjects.map((p) => [p.id, p]));

  const summary = computeAdminOrgSummary({
    profiles: rawProfiles,
    projects: rawProjects,
    tasks: rawTasks,
    now,
  });

  return {
    ...summary,
    projects: attachProjectTaskCounts(rawProjects, rawTasks, now).slice(0, 8),
    recentActivity: mapRecentActivity(rawActivity, profileNameMap, projectMap),
  };
}

/**
 * Fetches RLS-scoped Project Operations data for Project Manager.
 */
export async function getPmDashboardData(): Promise<PmDashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const [projectsRes, milestonesRes, tasksRes, profilesRes, activityRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase
      .from("milestones")
      .select("id, project_id, title, status, due_date, progress_percentage"),
    supabase
      .from("tasks")
      .select("id, project_id, milestone_id, title, status, priority, assignee_id, due_date, completed_at, created_at"),
    supabase
      .from("profiles")
      .select("id, full_name, role, department, team, is_active")
      .eq("is_active", true),
    supabase
      .from("activity_logs")
      .select("id, project_id, entity_type, action, actor_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const activeProjectIds = new Set(rawProjects.map((p) => p.id));
  const rawMilestones = (milestonesRes.data ?? []).filter((m) => activeProjectIds.has(m.project_id));
  const rawTasks = (tasksRes.data ?? []).filter((t) => activeProjectIds.has(t.project_id));
  const rawProfiles = profilesRes.data ?? [];
  const rawActivity = activityRes.data ?? [];

  const profileNameMap = new Map(rawProfiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(rawProjects.map((p) => [p.id, p]));

  const summary = computePmOperationsSummary({
    projects: rawProjects,
    milestones: rawMilestones,
    tasks: rawTasks,
    profiles: rawProfiles,
    now,
  });

  return {
    ...summary,
    projects: attachProjectTaskCounts(rawProjects, rawTasks, now).slice(0, 8),
    recentActivity: mapRecentActivity(rawActivity, profileNameMap, projectMap),
  };
}

/**
 * Fetches RLS-scoped Team Execution data for Team Leader (assigned projects only).
 */
export async function getTeamLeaderDashboardData(
  userId: string,
  userTeam: InternshipTeam | null = null
): Promise<TeamLeaderDashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const [projectsRes, membersRes, tasksRes, profilesRes, activityRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase.from("project_members").select("project_id, user_id, is_lead"),
    supabase
      .from("tasks")
      .select("id, project_id, milestone_id, title, status, priority, assignee_id, due_date, completed_at, created_at"),
    supabase
      .from("profiles")
      .select("id, full_name, role, department, team, is_active")
      .eq("is_active", true),
    supabase
      .from("activity_logs")
      .select("id, project_id, entity_type, action, actor_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(6),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const rawMembers = membersRes.data ?? [];
  const rawTasks = tasksRes.data ?? [];
  const rawProfiles = profilesRes.data ?? [];
  const rawActivity = activityRes.data ?? [];

  const profileNameMap = new Map(rawProfiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(rawProjects.map((p) => [p.id, p]));

  const summary = computeTeamLeaderExecutionSummary({
    currentUserId: userId,
    currentUserTeam: userTeam,
    projects: rawProjects,
    projectMembers: rawMembers,
    tasks: rawTasks,
    profiles: rawProfiles,
    now,
  });

  return {
    ...summary,
    projects: attachProjectTaskCounts(rawProjects, rawTasks, now),
    recentActivity: mapRecentActivity(rawActivity, profileNameMap, projectMap),
  };
}

/**
 * Fetches RLS-scoped Personal Workspace data for Team Member.
 * Never calls org-wide analytics; prioritizes tasks assigned strictly to `userId`.
 */
export async function getMemberDashboardData(
  userId: string,
  userTeam: InternshipTeam | null = null
): Promise<MemberDashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const [projectsRes, tasksRes, notifications, activityRes, profilesRes] = await Promise.all([
    supabase
      .from("projects")
      .select(
        "id, code, name, service_line, status, assigned_teams, start_date, target_end_date, progress_percentage, created_at"
      )
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, project_id, milestone_id, title, status, priority, assignee_id, due_date, completed_at, created_at")
      .eq("assignee_id", userId),
    getNotificationsList("all"),
    supabase
      .from("activity_logs")
      .select("id, project_id, entity_type, action, actor_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("profiles").select("id, full_name, role, department, team, is_active"),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const activeProjectIds = new Set(rawProjects.map((p) => p.id));
  const rawTasks = (tasksRes.data ?? []).filter((t) => activeProjectIds.has(t.project_id));
  const rawActivity = activityRes.data ?? [];
  const rawProfiles = profilesRes.data ?? [];

  const profileNameMap = new Map(rawProfiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(rawProjects.map((p) => [p.id, p]));

  const summary = computeMemberPersonalSummary({
    userId,
    userTeam,
    projects: rawProjects,
    tasks: rawTasks,
    profiles: rawProfiles,
    now,
  });

  return {
    ...summary,
    notifications: notifications.slice(0, 5),
    recentActivity: mapRecentActivity(rawActivity, profileNameMap, projectMap),
  };
}

import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isOverdue } from "@/lib/utils/dates";
import { isValidUuid } from "@/lib/utils/validation";
import type {
  ActivityLogRow,
  MilestoneRow,
  ProfileRow,
  ProjectMemberRow,
  ProjectRow,
  TaskRow,
} from "@/types/database";
import type { ProjectStatus, ServiceLine } from "@/types/domain";

export interface ProjectListItem extends ProjectRow {
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  member_count: number;
  milestone_count: number;
}

export interface ProjectMemberWithProfile extends ProjectMemberRow {
  profile: Pick<
    ProfileRow,
    "id" | "full_name" | "email" | "role" | "department" | "team" | "job_title"
  >;
}

export interface MilestoneWithCounts extends MilestoneRow {
  total_tasks: number;
  completed_tasks: number;
}

export interface ProjectActivityEntry extends ActivityLogRow {
  actor_name: string;
}

export interface ProjectDetailData {
  project: ProjectRow;
  members: ProjectMemberWithProfile[];
  availableProfiles: Pick<
    ProfileRow,
    "id" | "full_name" | "email" | "role" | "department" | "team" | "job_title"
  >[];
  milestones: MilestoneWithCounts[];
  tasks: (TaskRow & { assignee_name: string | null })[];
  activity: ProjectActivityEntry[];
  isCurrentUserMember: boolean;
}

export interface ProjectFilters {
  status?: ProjectStatus | "all";
  serviceLine?: ServiceLine | "all";
  query?: string;
}

/**
 * Lists all RLS-accessible projects with live task, member, and milestone counts.
 */
export async function getProjectsList(filters: ProjectFilters = {}): Promise<ProjectListItem[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  let projectQuery = supabase
    .from("projects")
    .select("*")
    .order("updated_at", { ascending: false });

  if (filters.status && filters.status !== "all") {
    projectQuery = projectQuery.eq("status", filters.status);
  } else {
    projectQuery = projectQuery.neq("status", "archived");
  }

  if (filters.serviceLine && filters.serviceLine !== "all") {
    projectQuery = projectQuery.eq("service_line", filters.serviceLine);
  }

  const [projectsRes, tasksRes, membersRes, milestonesRes] = await Promise.all([
    projectQuery,
    supabase.from("tasks").select("project_id, status, due_date"),
    supabase.from("project_members").select("project_id"),
    supabase.from("milestones").select("project_id"),
  ]);

  let projects = projectsRes.data ?? [];

  if (filters.query && filters.query.trim().length > 0) {
    const q = filters.query.trim().toLowerCase();
    projects = projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false)
    );
  }

  const taskMap = new Map<string, { total: number; completed: number; overdue: number }>();
  for (const t of tasksRes.data ?? []) {
    const cur = taskMap.get(t.project_id) ?? { total: 0, completed: 0, overdue: 0 };
    cur.total += 1;
    if (t.status === "completed") cur.completed += 1;
    else if (isOverdue(t.due_date, t.status, now)) cur.overdue += 1;
    taskMap.set(t.project_id, cur);
  }

  const memberCountMap = new Map<string, number>();
  for (const m of membersRes.data ?? []) {
    memberCountMap.set(m.project_id, (memberCountMap.get(m.project_id) ?? 0) + 1);
  }

  const milestoneCountMap = new Map<string, number>();
  for (const ms of milestonesRes.data ?? []) {
    milestoneCountMap.set(ms.project_id, (milestoneCountMap.get(ms.project_id) ?? 0) + 1);
  }

  return projects.map((p) => {
    const counts = taskMap.get(p.id) ?? { total: 0, completed: 0, overdue: 0 };
    return {
      ...p,
      total_tasks: counts.total,
      completed_tasks: counts.completed,
      overdue_tasks: counts.overdue,
      member_count: memberCountMap.get(p.id) ?? 0,
      milestone_count: milestoneCountMap.get(p.id) ?? 0,
    };
  });
}

/**
 * Fetches full detail for a single project. Returns null if not found or unauthorized by RLS.
 */
export async function getProjectDetail(
  projectId: string,
  currentUserId: string
): Promise<ProjectDetailData | null> {
  if (!isValidUuid(projectId)) return null;
  const supabase = await createSupabaseServerClient();

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (projectError || !project) {
    return null;
  }

  const [membersRes, profilesRes, milestonesRes, tasksRes, activityRes] = await Promise.all([
    supabase
      .from("project_members")
      .select("*")
      .eq("project_id", projectId)
      .order("is_lead", { ascending: false })
      .order("assigned_at", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, full_name, email, role, department, team, job_title")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("milestones")
      .select("*")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("tasks")
      .select("*")
      .eq("project_id", projectId)
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const allProfiles = profilesRes.data ?? [];
  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));

  const rawMembers = membersRes.data ?? [];
  const members: ProjectMemberWithProfile[] = rawMembers
    .map((m) => {
      const profile = profileMap.get(m.user_id);
      if (!profile) return null;
      return { ...m, profile };
    })
    .filter((m): m is ProjectMemberWithProfile => m !== null);

  const assignedUserIds = new Set(rawMembers.map((m) => m.user_id));
  const availableProfiles = allProfiles.filter((p) => !assignedUserIds.has(p.id));
  const isCurrentUserMember = assignedUserIds.has(currentUserId);

  const rawTasks = tasksRes.data ?? [];
  const milestoneTaskCounts = new Map<string, { total: number; completed: number }>();
  for (const t of rawTasks) {
    if (!t.milestone_id) continue;
    const cur = milestoneTaskCounts.get(t.milestone_id) ?? { total: 0, completed: 0 };
    cur.total += 1;
    if (t.status === "completed") cur.completed += 1;
    milestoneTaskCounts.set(t.milestone_id, cur);
  }

  const milestones: MilestoneWithCounts[] = (milestonesRes.data ?? []).map((ms) => {
    const counts = milestoneTaskCounts.get(ms.id) ?? { total: 0, completed: 0 };
    return {
      ...ms,
      total_tasks: counts.total,
      completed_tasks: counts.completed,
    };
  });

  const tasks = rawTasks.map((t) => ({
    ...t,
    assignee_name: t.assignee_id ? (profileMap.get(t.assignee_id)?.full_name ?? "Assigned") : null,
  }));

  const activity: ProjectActivityEntry[] = (activityRes.data ?? []).map((a) => ({
    ...a,
    actor_name: a.actor_id ? (profileMap.get(a.actor_id)?.full_name ?? "Team Member") : "System",
  }));

  return {
    project,
    members,
    availableProfiles,
    milestones,
    tasks,
    activity,
    isCurrentUserMember,
  };
}

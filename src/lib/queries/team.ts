import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isOverdue } from "@/lib/utils/dates";
import { isValidUuid } from "@/lib/utils/validation";
import type { ProfileRow, ProjectRow, TaskRow } from "@/types/database";
import type { InternshipTeam, UserRole } from "@/types/domain";

export interface TeamDirectoryMember extends ProfileRow {
  assigned_project_count: number;
  open_task_count: number;
  overdue_task_count: number;
}

export interface TeamDirectoryFilters {
  role?: UserRole | "all";
  team?: InternshipTeam | "unassigned" | "all";
  status?: "active" | "inactive" | "all";
  query?: string;
}

export interface MemberProfileDetail {
  member: ProfileRow;
  assignedProjects: (Pick<ProjectRow, "id" | "code" | "name" | "status" | "progress_percentage"> & {
    is_lead: boolean;
  })[];
  assignedTasks: (Pick<
    TaskRow,
    "id" | "project_id" | "title" | "status" | "priority" | "due_date"
  > & {
    project_code: string;
    is_overdue: boolean;
  })[];
  workload: {
    totalTasks: number;
    openTasks: number;
    inReviewTasks: number;
    completedTasks: number;
    overdueTasks: number;
  };
}

/**
 * Lists RLS-visible team members with project & task workload counts.
 * Admins see both active and inactive accounts; other roles see active accounts only.
 */
export async function getTeamDirectory(
  filters: TeamDirectoryFilters = {}
): Promise<TeamDirectoryMember[]> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  let profileQuery = supabase
    .from("profiles")
    .select("*")
    .order("is_active", { ascending: false })
    .order("full_name", { ascending: true });

  if (filters.role && filters.role !== "all") {
    profileQuery = profileQuery.eq("role", filters.role);
  }
  if (filters.team && filters.team !== "all") {
    if (filters.team === "unassigned") {
      profileQuery = profileQuery.is("team", null);
    } else {
      profileQuery = profileQuery.eq("team", filters.team);
    }
  }
  if (filters.status === "active") {
    profileQuery = profileQuery.eq("is_active", true);
  } else if (filters.status === "inactive") {
    profileQuery = profileQuery.eq("is_active", false);
  }

  const [profilesRes, membershipsRes, tasksRes] = await Promise.all([
    profileQuery,
    supabase.from("project_members").select("user_id, project_id"),
    supabase.from("tasks").select("assignee_id, status, due_date"),
  ]);

  let profiles = profilesRes.data ?? [];
  if (filters.query && filters.query.trim().length > 0) {
    const q = filters.query.trim().toLowerCase();
    profiles = profiles.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        (p.job_title?.toLowerCase().includes(q) ?? false)
    );
  }

  const projectCountMap = new Map<string, number>();
  for (const m of membershipsRes.data ?? []) {
    projectCountMap.set(m.user_id, (projectCountMap.get(m.user_id) ?? 0) + 1);
  }

  const taskStatsMap = new Map<string, { open: number; overdue: number }>();
  for (const t of tasksRes.data ?? []) {
    if (!t.assignee_id || t.status === "completed") continue;
    const cur = taskStatsMap.get(t.assignee_id) ?? { open: 0, overdue: 0 };
    cur.open += 1;
    if (isOverdue(t.due_date, t.status, now)) {
      cur.overdue += 1;
    }
    taskStatsMap.set(t.assignee_id, cur);
  }

  return profiles.map((p) => {
    const stats = taskStatsMap.get(p.id) ?? { open: 0, overdue: 0 };
    return {
      ...p,
      assigned_project_count: projectCountMap.get(p.id) ?? 0,
      open_task_count: stats.open,
      overdue_task_count: stats.overdue,
    };
  });
}

/**
 * Fetches a single member profile along with RLS-authorized projects & tasks.
 * Never leaks unassigned project/task details to unauthorized viewers.
 */
export async function getMemberProfileDetail(userId: string): Promise<MemberProfileDetail | null> {
  if (!isValidUuid(userId)) return null;
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const { data: member, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error || !member) {
    return null;
  }

  const [membershipsRes, projectsRes, tasksRes] = await Promise.all([
    supabase
      .from("project_members")
      .select("project_id, is_lead")
      .eq("user_id", userId),
    supabase
      .from("projects")
      .select("id, code, name, status, progress_percentage")
      .neq("status", "archived"),
    supabase
      .from("tasks")
      .select("id, project_id, title, status, priority, due_date")
      .eq("assignee_id", userId)
      .order("due_date", { ascending: true, nullsFirst: false }),
  ]);

  const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));

  const assignedProjects = (membershipsRes.data ?? [])
    .map((m) => {
      const proj = projectMap.get(m.project_id);
      if (!proj) return null;
      return { ...proj, is_lead: m.is_lead };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const rawTasks = tasksRes.data ?? [];
  const assignedTasks = rawTasks.map((t) => ({
    ...t,
    project_code: projectMap.get(t.project_id)?.code ?? "—",
    is_overdue: isOverdue(t.due_date, t.status, now),
  }));

  let openTasks = 0;
  let inReviewTasks = 0;
  let completedTasks = 0;
  let overdueTasks = 0;

  for (const t of assignedTasks) {
    if (t.status === "completed") {
      completedTasks += 1;
    } else {
      openTasks += 1;
      if (t.status === "review") inReviewTasks += 1;
      if (t.is_overdue) overdueTasks += 1;
    }
  }

  return {
    member,
    assignedProjects,
    assignedTasks,
    workload: {
      totalTasks: assignedTasks.length,
      openTasks,
      inReviewTasks,
      completedTasks,
      overdueTasks,
    },
  };
}

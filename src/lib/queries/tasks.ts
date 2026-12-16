import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isDueSoon, isOverdue } from "@/lib/utils/dates";
import { isValidUuid } from "@/lib/utils/validation";
import type {
  ActivityLogRow,
  MilestoneRow,
  ProfileRow,
  ProjectRow,
  TaskRow,
} from "@/types/database";
import type { TaskPriority, TaskStatus } from "@/types/domain";

export interface EnrichedTask extends TaskRow {
  project_code: string;
  project_name: string;
  milestone_title: string | null;
  assignee_name: string | null;
  is_overdue: boolean;
  is_due_soon: boolean;
}

export interface TaskListFilters {
  projectId?: string;
  status?: TaskStatus | "all";
  priority?: TaskPriority | "all";
  assignee?: "all" | "mine" | "unassigned";
  query?: string;
  currentUserId: string;
}

export interface TaskListResult {
  tasks: EnrichedTask[];
  projects: Pick<ProjectRow, "id" | "code" | "name">[];
  memberProjectIds: string[];
}

export interface TaskDetailData {
  task: TaskRow;
  project: Pick<ProjectRow, "id" | "code" | "name" | "status" | "assigned_teams">;
  milestone: Pick<MilestoneRow, "id" | "title"> | null;
  milestones: Pick<MilestoneRow, "id" | "title" | "sort_order">[];
  projectMembers: Pick<ProfileRow, "id" | "full_name" | "role" | "department" | "team">[];
  assigneeName: string | null;
  creatorName: string;
  activity: (ActivityLogRow & { actor_name: string })[];
  isCurrentUserMember: boolean;
}

export interface DeadlinesData {
  overdue: EnrichedTask[];
  dueSoon: EnrichedTask[];
  upcoming: EnrichedTask[];
  projects: Pick<ProjectRow, "id" | "code" | "name">[];
  memberProjectIds: string[];
}

/**
 * Fetches RLS-scoped tasks across authorized projects with rich metadata.
 */
export async function getTasksList(filters: TaskListFilters): Promise<TaskListResult> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  let taskQuery = supabase
    .from("tasks")
    .select("*")
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (filters.projectId && filters.projectId !== "all") {
    taskQuery = taskQuery.eq("project_id", filters.projectId);
  }
  if (filters.status && filters.status !== "all") {
    taskQuery = taskQuery.eq("status", filters.status);
  }
  if (filters.priority && filters.priority !== "all") {
    taskQuery = taskQuery.eq("priority", filters.priority);
  }
  if (filters.assignee === "mine") {
    taskQuery = taskQuery.eq("assignee_id", filters.currentUserId);
  } else if (filters.assignee === "unassigned") {
    taskQuery = taskQuery.is("assignee_id", null);
  }

  const [tasksRes, projectsRes, milestonesRes, profilesRes, membershipsRes] = await Promise.all([
    taskQuery,
    supabase.from("projects").select("id, code, name").neq("status", "archived").order("code"),
    supabase.from("milestones").select("id, title"),
    supabase.from("profiles").select("id, full_name"),
    supabase.from("project_members").select("project_id").eq("user_id", filters.currentUserId),
  ]);

  const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));
  const milestoneMap = new Map((milestonesRes.data ?? []).map((m) => [m.id, m.title]));
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));

  let enriched: EnrichedTask[] = (tasksRes.data ?? [])
    .filter((t) => projectMap.has(t.project_id))
    .map((t) => {
      const proj = projectMap.get(t.project_id);
      const overdue = isOverdue(t.due_date, t.status, now);
      const dueSoon = !overdue && isDueSoon(t.due_date, t.status, 7, now);
      return {
        ...t,
        project_code: proj?.code ?? "—",
        project_name: proj?.name ?? "Unknown Project",
        milestone_title: t.milestone_id ? (milestoneMap.get(t.milestone_id) ?? null) : null,
        assignee_name: t.assignee_id ? (profileMap.get(t.assignee_id) ?? "Assigned") : null,
        is_overdue: overdue,
        is_due_soon: dueSoon,
      };
    });

  if (filters.query && filters.query.trim().length > 0) {
    const q = filters.query.trim().toLowerCase();
    enriched = enriched.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.project_code.toLowerCase().includes(q) ||
        (t.description?.toLowerCase().includes(q) ?? false) ||
        (t.assignee_name?.toLowerCase().includes(q) ?? false)
    );
  }

  return {
    tasks: enriched,
    projects: projectsRes.data ?? [],
    memberProjectIds: (membershipsRes.data ?? []).map((m) => m.project_id),
  };
}

/**
 * Fetches full detail for a single task (null if unauthorized by RLS or missing).
 */
export async function getTaskDetail(
  taskId: string,
  currentUserId: string
): Promise<TaskDetailData | null> {
  if (!isValidUuid(taskId)) return null;
  const supabase = await createSupabaseServerClient();

  const { data: task, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .single();

  if (error || !task) {
    return null;
  }

  const [projectRes, milestonesRes, membersRes, profilesRes, activityRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name, status, assigned_teams")
      .eq("id", task.project_id)
      .single(),
    supabase
      .from("milestones")
      .select("id, title, sort_order")
      .eq("project_id", task.project_id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", task.project_id),
    supabase
      .from("profiles")
      .select("id, full_name, role, department, team")
      .eq("is_active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("entity_type", "task")
      .eq("entity_id", task.id)
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  if (!projectRes.data) {
    return null;
  }

  const allProfiles = profilesRes.data ?? [];
  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));
  const memberIds = new Set((membersRes.data ?? []).map((m) => m.user_id));

  // Assignable members: project members (plus all active profiles fallback if no members assigned yet)
  const projectMembers =
    memberIds.size > 0
      ? allProfiles.filter((p) => memberIds.has(p.id))
      : allProfiles;

  const milestones = milestonesRes.data ?? [];
  const milestone = task.milestone_id
    ? (milestones.find((m) => m.id === task.milestone_id) ?? null)
    : null;

  const activity = (activityRes.data ?? []).map((a) => ({
    ...a,
    actor_name: a.actor_id ? (profileMap.get(a.actor_id)?.full_name ?? "Team Member") : "System",
  }));

  return {
    task,
    project: projectRes.data,
    milestone: milestone ? { id: milestone.id, title: milestone.title } : null,
    milestones,
    projectMembers,
    assigneeName: task.assignee_id ? (profileMap.get(task.assignee_id)?.full_name ?? "Assigned") : null,
    creatorName: profileMap.get(task.created_by)?.full_name ?? "Team Member",
    activity,
    isCurrentUserMember: memberIds.has(currentUserId),
  };
}

/**
 * Fetches prioritized open-deadline tasks split into Overdue, Due Soon (<=7d), and Upcoming (>7d).
 */
export async function getDeadlinesData(params: {
  projectId?: string;
  scope?: "all" | "mine";
  currentUserId: string;
}): Promise<DeadlinesData> {
  const result = await getTasksList({
    projectId: params.projectId,
    assignee: params.scope === "mine" ? "mine" : "all",
    currentUserId: params.currentUserId,
  });

  const openWithDeadline = result.tasks.filter(
    (t) => t.status !== "completed" && Boolean(t.due_date)
  );

  const overdue = openWithDeadline.filter((t) => t.is_overdue);
  const dueSoon = openWithDeadline.filter((t) => !t.is_overdue && t.is_due_soon);
  const upcoming = openWithDeadline.filter((t) => !t.is_overdue && !t.is_due_soon);

  return {
    overdue,
    dueSoon,
    upcoming,
    projects: result.projects,
    memberProjectIds: result.memberProjectIds,
  };
}

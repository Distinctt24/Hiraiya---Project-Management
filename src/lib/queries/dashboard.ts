import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { computeDashboardMetrics, type DashboardMetrics } from "@/lib/utils/dashboard-metrics";
import { isDueSoon, isOverdue } from "@/lib/utils/dates";
import type { ProjectRow, TaskRow } from "@/types/database";

export interface DashboardProjectItem extends ProjectRow {
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
}

export interface DashboardDeadlineItem {
  id: string;
  title: string;
  status: TaskRow["status"];
  priority: TaskRow["priority"];
  due_date: string;
  is_overdue: boolean;
  project_id: string;
  project_code: string;
  project_name: string;
  assignee_name: string | null;
}

export interface DashboardActivityItem {
  id: string;
  entity_type: string;
  action: string;
  created_at: string;
  actor_name: string;
  project_code: string | null;
  metadata: Record<string, unknown>;
}

export interface DashboardData {
  metrics: DashboardMetrics;
  projects: DashboardProjectItem[];
  deadlineAlerts: DashboardDeadlineItem[];
  recentActivity: DashboardActivityItem[];
}

/**
 * Fetches RLS-scoped Dashboard data for the currently authenticated user.
 * Admin/PM receive organization-wide data; Team Leaders/Members receive only
 * projects and tasks authorized by PostgreSQL RLS policies.
 */
export async function getDashboardData(): Promise<DashboardData> {
  const supabase = await createSupabaseServerClient();
  const now = new Date();

  const [projectsRes, tasksRes, activityRes, profilesRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, project_id, title, status, priority, assignee_id, due_date")
      .order("due_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("activity_logs")
      .select("id, project_id, entity_type, action, actor_id, metadata, created_at")
      .order("created_at", { ascending: false })
      .limit(8),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const rawProjects = projectsRes.data ?? [];
  const rawTasks = tasksRes.data ?? [];
  const rawActivity = activityRes.data ?? [];
  const rawProfiles = profilesRes.data ?? [];

  const profileNameMap = new Map<string, string>(
    rawProfiles.map((p) => [p.id, p.full_name])
  );
  const projectMap = new Map<string, ProjectRow>(rawProjects.map((p) => [p.id, p]));

  // Aggregate per-project task counts
  const taskCountsByProject = new Map<
    string,
    { total: number; completed: number; overdue: number }
  >();

  for (const task of rawTasks) {
    const current = taskCountsByProject.get(task.project_id) ?? {
      total: 0,
      completed: 0,
      overdue: 0,
    };
    current.total += 1;
    if (task.status === "completed") {
      current.completed += 1;
    } else if (isOverdue(task.due_date, task.status, now)) {
      current.overdue += 1;
    }
    taskCountsByProject.set(task.project_id, current);
  }

  const projects: DashboardProjectItem[] = rawProjects.map((project) => {
    const counts = taskCountsByProject.get(project.id) ?? {
      total: 0,
      completed: 0,
      overdue: 0,
    };
    return {
      ...project,
      total_tasks: counts.total,
      completed_tasks: counts.completed,
      overdue_tasks: counts.overdue,
    };
  });

  // Build prioritized deadline alerts: Overdue first, then Due Soon (within 7 days)
  const deadlineAlerts: DashboardDeadlineItem[] = rawTasks
    .filter((task): task is typeof task & { due_date: string } => {
      if (!task.due_date || task.status === "completed") return false;
      return isOverdue(task.due_date, task.status, now) || isDueSoon(task.due_date, task.status, 7, now);
    })
    .map((task) => {
      const project = projectMap.get(task.project_id);
      return {
        id: task.id,
        title: task.title,
        status: task.status,
        priority: task.priority,
        due_date: task.due_date,
        is_overdue: isOverdue(task.due_date, task.status, now),
        project_id: task.project_id,
        project_code: project?.code ?? "—",
        project_name: project?.name ?? "Unknown Project",
        assignee_name: task.assignee_id ? (profileNameMap.get(task.assignee_id) ?? "Assigned") : null,
      };
    })
    .sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      return a.due_date.localeCompare(b.due_date);
    })
    .slice(0, 6);

  const recentActivity: DashboardActivityItem[] = rawActivity.map((entry) => {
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

  const metrics = computeDashboardMetrics(rawProjects, rawTasks, now);

  return {
    metrics,
    projects,
    deadlineAlerts,
    recentActivity,
  };
}

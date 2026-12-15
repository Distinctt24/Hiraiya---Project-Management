import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidUuid } from "@/lib/utils/validation";
import type {
  ActivityLogRow,
  NotificationRow,
  ProfileRow,
  ProjectRow,
  TaskCommentRow,
} from "@/types/database";

export interface EnrichedComment extends TaskCommentRow {
  author_name: string;
  author_role: ProfileRow["role"];
}

export interface EnrichedNotification extends NotificationRow {
  actor_name: string;
  project_code: string | null;
}

export interface PaginatedActivityResult {
  entries: (ActivityLogRow & {
    actor_name: string;
    project_code: string | null;
    project_name: string | null;
  })[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  projects: Pick<ProjectRow, "id" | "code" | "name">[];
  actors: Pick<ProfileRow, "id" | "full_name">[];
}

export async function getTaskComments(taskId: string): Promise<EnrichedComment[]> {
  if (!isValidUuid(taskId)) return [];
  const supabase = await createSupabaseServerClient();

  const [commentsRes, profilesRes] = await Promise.all([
    supabase
      .from("task_comments")
      .select("*")
      .eq("task_id", taskId)
      .order("created_at", { ascending: true }),
    supabase.from("profiles").select("id, full_name, role"),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  return (commentsRes.data ?? []).map((c) => {
    const author = profileMap.get(c.author_id);
    return {
      ...c,
      author_name: author?.full_name ?? "Team Member",
      author_role: author?.role ?? "member",
    };
  });
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createSupabaseServerClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false);
  return count ?? 0;
}

export async function getNotificationsList(
  filter: "all" | "unread" = "all"
): Promise<EnrichedNotification[]> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (filter === "unread") {
    query = query.eq("is_read", false);
  }

  const [notifRes, profilesRes, projectsRes] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name"),
    supabase.from("projects").select("id, code"),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));
  const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p.code]));

  return (notifRes.data ?? []).map((n) => ({
    ...n,
    actor_name: n.actor_id ? (profileMap.get(n.actor_id) ?? "Team Member") : "System",
    project_code: n.project_id ? (projectMap.get(n.project_id) ?? null) : null,
  }));
}

export async function getGlobalActivityLog(params: {
  projectId?: string;
  actorId?: string;
  entityType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedActivityResult> {
  const supabase = await createSupabaseServerClient();
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 20));
  const page = Math.max(1, params.page ?? 1);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let logQuery = supabase
    .from("activity_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.projectId && params.projectId !== "all") {
    logQuery = logQuery.eq("project_id", params.projectId);
  }
  if (params.actorId && params.actorId !== "all") {
    logQuery = logQuery.eq("actor_id", params.actorId);
  }
  const validEntityTypes: ActivityLogRow["entity_type"][] = [
    "project",
    "milestone",
    "task",
    "member",
    "user",
  ];
  if (
    params.entityType &&
    validEntityTypes.includes(params.entityType as ActivityLogRow["entity_type"])
  ) {
    logQuery = logQuery.eq(
      "entity_type",
      params.entityType as ActivityLogRow["entity_type"]
    );
  }
  if (params.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(params.dateFrom)) {
    logQuery = logQuery.gte("created_at", `${params.dateFrom}T00:00:00Z`);
  }
  if (params.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(params.dateTo)) {
    logQuery = logQuery.lte("created_at", `${params.dateTo}T23:59:59.999Z`);
  }

  const [logsRes, projectsRes, profilesRes] = await Promise.all([
    logQuery,
    supabase.from("projects").select("id, code, name").order("code"),
    supabase.from("profiles").select("id, full_name").order("full_name"),
  ]);

  const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));
  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));

  const totalCount = logsRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const entries = (logsRes.data ?? []).map((entry) => {
    const project = entry.project_id ? projectMap.get(entry.project_id) : undefined;
    return {
      ...entry,
      actor_name: entry.actor_id ? (profileMap.get(entry.actor_id) ?? "Team Member") : "System",
      project_code: project?.code ?? null,
      project_name: project?.name ?? null,
    };
  });

  return {
    entries,
    totalCount,
    page,
    pageSize,
    totalPages,
    projects: projectsRes.data ?? [],
    actors: profilesRes.data ?? [],
  };
}

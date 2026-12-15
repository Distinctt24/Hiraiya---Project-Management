import { NextResponse } from "next/server";
import { canAccessAnalyticsAndReports } from "@/lib/auth/permissions";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { getAnalyticsReport } from "@/lib/queries/analytics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { buildCsv } from "@/lib/utils/csv";
import { isValidIsoDateString } from "@/lib/utils/validation";
import {
  DEPARTMENT_LABELS,
  PROJECT_STATUS_LABELS,
  SERVICE_LINE_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  USER_ROLE_LABELS,
  type ServiceLine,
} from "@/types/domain";

type ReportType = "projects" | "tasks" | "delivery" | "workload";

const VALID_TYPES = new Set<ReportType>(["projects", "tasks", "delivery", "workload"]);

export async function GET(request: Request) {
  // Enforce authentication & active profile server-side
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Enforce role-based export governance independently of UI visibility
  if (!canAccessAnalyticsAndReports(profile)) {
    return NextResponse.json(
      { error: "Forbidden: insufficient permissions to export reports." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawType = (searchParams.get("type") ?? "projects") as ReportType;
  if (!VALID_TYPES.has(rawType)) {
    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  }

  const dateFrom = searchParams.get("from");
  const dateTo = searchParams.get("to");
  if ((dateFrom && !isValidIsoDateString(dateFrom)) || (dateTo && !isValidIsoDateString(dateTo))) {
    return NextResponse.json({ error: "Invalid date format. Expected YYYY-MM-DD." }, { status: 400 });
  }
  const serviceLine = (searchParams.get("serviceLine") as ServiceLine | "all" | null) ?? "all";

  const today = new Date().toISOString().slice(0, 10);
  let csvContent = "";

  if (rawType === "tasks") {
    const supabase = await createSupabaseServerClient();
    const [tasksRes, projectsRes, profilesRes] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, project_id, title, status, priority, assignee_id, due_date, completed_at, created_at")
        .order("due_date", { ascending: true, nullsFirst: false }),
      supabase.from("projects").select("id, code, name, service_line").neq("status", "archived"),
      supabase.from("profiles").select("id, full_name"),
    ]);

    const projectMap = new Map((projectsRes.data ?? []).map((p) => [p.id, p]));
    const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p.full_name]));

    const filteredTasks = (tasksRes.data ?? []).filter((t) => {
      const proj = projectMap.get(t.project_id);
      if (!proj) return false;
      if (serviceLine !== "all" && proj.service_line !== serviceLine) return false;
      const anchor = (t.due_date ?? t.created_at).slice(0, 10);
      if (dateFrom && anchor < dateFrom) return false;
      if (dateTo && anchor > dateTo) return false;
      return true;
    });

    csvContent = buildCsv(
      ["Project Code", "Project Name", "Task Title", "Stage", "Priority", "Assignee", "Deadline", "Completed At"],
      filteredTasks.map((t) => {
        const proj = projectMap.get(t.project_id);
        return [
          proj?.code ?? "",
          proj?.name ?? "",
          t.title,
          TASK_STATUS_LABELS[t.status],
          TASK_PRIORITY_LABELS[t.priority],
          t.assignee_id ? (profileMap.get(t.assignee_id) ?? "Assigned") : "Unassigned",
          t.due_date ?? "",
          t.completed_at ?? "",
        ];
      })
    );
  } else {
    const report = await getAnalyticsReport({
      dateFrom,
      dateTo,
      serviceLine,
    });

    if (rawType === "projects") {
      csvContent = buildCsv(
        [
          "Code",
          "Project Name",
          "Service Line",
          "Status",
          "Target Delivery Date",
          "Progress (%)",
          "Completed Tasks",
          "Total Tasks",
          "Overdue Tasks",
          "Completed Milestones",
          "Total Milestones",
          "Delayed",
        ],
        report.projectPerformance.map((p) => [
          p.code,
          p.name,
          SERVICE_LINE_LABELS[p.service_line],
          PROJECT_STATUS_LABELS[p.status],
          p.target_end_date ?? "",
          p.progress_percentage,
          p.completed_tasks,
          p.total_tasks,
          p.overdue_tasks,
          p.completed_milestones,
          p.total_milestones,
          p.is_delayed ? "Yes" : "No",
        ])
      );
    } else if (rawType === "delivery") {
      const s = report.summary;
      csvContent = buildCsv(
        ["Metric", "Value"],
        [
          ["Total Projects", s.totalProjects],
          ["Active Projects", s.activeProjects],
          ["Completed Projects", s.completedProjects],
          ["Delayed Projects", s.delayedProjects],
          ["Project Completion Rate (%)", s.projectCompletionRate],
          ["Average Project Progress (%)", s.averageProjectProgress],
          ["Total Milestones", s.totalMilestones],
          ["Completed Milestones", s.completedMilestones],
          ["Milestone Completion Rate (%)", s.milestoneCompletionRate],
          ["Total Tasks", s.totalTasks],
          ["Completed Tasks", s.completedTasks],
          ["Open Tasks", s.pendingTasks],
          ["Review Backlog", s.reviewBacklog],
          ["Overdue Tasks", s.overdueTasks],
          ["Task Completion Rate (%)", s.taskCompletionRate],
        ]
      );
    } else {
      csvContent = buildCsv(
        ["Team Member", "Role", "Department", "Total Assigned", "Open Tasks", "In Review", "Overdue", "Completed"],
        report.teamWorkload.map((w) => [
          w.full_name,
          USER_ROLE_LABELS[w.role],
          DEPARTMENT_LABELS[w.department],
          w.total_assigned,
          w.open_tasks,
          w.in_review_tasks,
          w.overdue_tasks,
          w.completed_tasks,
        ])
      );
    }
  }

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hiraiya-${rawType}-report-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

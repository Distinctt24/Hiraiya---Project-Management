import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  computeAnalyticsReport,
  type AnalyticsFilterInput,
  type AnalyticsReport,
} from "@/lib/utils/analytics-engine";

/**
 * Fetches RLS-authorized project, milestone, task, and profile datasets in parallel
 * (avoiding SQL join fan-out) and computes the operational analytics report.
 */
export async function getAnalyticsReport(
  filters: AnalyticsFilterInput = {}
): Promise<AnalyticsReport> {
  const supabase = await createSupabaseServerClient();

  const [projectsRes, milestonesRes, tasksRes, profilesRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name, service_line, status, start_date, target_end_date, progress_percentage, created_at")
      .neq("status", "archived")
      .order("code", { ascending: true }),
    supabase
      .from("milestones")
      .select("id, project_id, status, progress_percentage, due_date"),
    supabase
      .from("tasks")
      .select("id, project_id, milestone_id, title, status, priority, assignee_id, due_date, completed_at, created_at"),
    supabase
      .from("profiles")
      .select("id, full_name, role, department, is_active")
      .eq("is_active", true),
  ]);

  return computeAnalyticsReport({
    projects: projectsRes.data ?? [],
    milestones: milestonesRes.data ?? [],
    tasks: tasksRes.data ?? [],
    profiles: profilesRes.data ?? [],
    filters,
  });
}

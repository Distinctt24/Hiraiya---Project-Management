import { isDueSoon, isOverdue } from "@/lib/utils/dates";
import type { ProjectStatus, TaskStatus } from "@/types/domain";

export interface ProjectSummaryInput {
  id: string;
  status: ProjectStatus;
  progress_percentage: number;
}

export interface TaskSummaryInput {
  id: string;
  project_id: string;
  status: TaskStatus;
  due_date: string | null;
}

export interface DashboardMetrics {
  totalProjects: number;
  ongoingProjects: number;
  pendingProjects: number;
  completedProjects: number;
  onHoldProjects: number;
  totalTasks: number;
  openTasks: number;
  inReviewTasks: number;
  completedTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  averageProgress: number;
}

/**
 * Pure aggregation helper for Project Dashboard KPIs.
 * Operates strictly on RLS-authorized rows returned for the current user.
 */
export function computeDashboardMetrics(
  projects: ProjectSummaryInput[],
  tasks: TaskSummaryInput[],
  now: Date = new Date()
): DashboardMetrics {
  const nonArchivedProjects = projects.filter((p) => p.status !== "archived");

  let ongoingProjects = 0;
  let pendingProjects = 0;
  let completedProjects = 0;
  let onHoldProjects = 0;
  let progressSum = 0;

  for (const project of nonArchivedProjects) {
    progressSum += project.progress_percentage;
    if (project.status === "ongoing") ongoingProjects += 1;
    else if (project.status === "pending") pendingProjects += 1;
    else if (project.status === "completed") completedProjects += 1;
    else if (project.status === "on_hold") onHoldProjects += 1;
  }

  let openTasks = 0;
  let inReviewTasks = 0;
  let completedTasks = 0;
  let overdueTasks = 0;
  let dueSoonTasks = 0;

  for (const task of tasks) {
    if (task.status === "completed") {
      completedTasks += 1;
    } else {
      openTasks += 1;
      if (task.status === "review") inReviewTasks += 1;
      if (isOverdue(task.due_date, task.status, now)) {
        overdueTasks += 1;
      } else if (isDueSoon(task.due_date, task.status, 7, now)) {
        dueSoonTasks += 1;
      }
    }
  }

  const averageProgress =
    nonArchivedProjects.length > 0 ? Math.round(progressSum / nonArchivedProjects.length) : 0;

  return {
    totalProjects: nonArchivedProjects.length,
    ongoingProjects,
    pendingProjects,
    completedProjects,
    onHoldProjects,
    totalTasks: tasks.length,
    openTasks,
    inReviewTasks,
    completedTasks,
    overdueTasks,
    dueSoonTasks,
    averageProgress,
  };
}

import { isOverdue, parseIsoDate } from "@/lib/utils/dates";
import type {
  MilestoneStatus,
  ProjectStatus,
  ServiceLine,
  TaskPriority,
  TaskStatus,
  UserDepartment,
  UserRole,
} from "@/types/domain";

export interface AnalyticsProjectRow {
  id: string;
  code: string;
  name: string;
  service_line: ServiceLine;
  status: ProjectStatus;
  start_date: string | null;
  target_end_date: string | null;
  progress_percentage: number;
  created_at: string;
}

export interface AnalyticsMilestoneRow {
  id: string;
  project_id: string;
  status: MilestoneStatus;
  progress_percentage: number;
  due_date: string | null;
}

export interface AnalyticsTaskRow {
  id: string;
  project_id: string;
  milestone_id: string | null;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AnalyticsProfileRow {
  id: string;
  full_name: string;
  role: UserRole;
  department: UserDepartment;
  is_active: boolean;
}

export interface AnalyticsFilterInput {
  dateFrom?: string | null;
  dateTo?: string | null;
  serviceLine?: ServiceLine | "all" | null;
}

export interface ProjectPerformanceItem {
  id: string;
  code: string;
  name: string;
  service_line: ServiceLine;
  status: ProjectStatus;
  target_end_date: string | null;
  progress_percentage: number;
  total_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
  total_milestones: number;
  completed_milestones: number;
  is_delayed: boolean;
}

export interface WorkloadMemberItem {
  user_id: string;
  full_name: string;
  role: UserRole;
  department: UserDepartment;
  total_assigned: number;
  open_tasks: number;
  in_review_tasks: number;
  completed_tasks: number;
  overdue_tasks: number;
}

export interface CompletionTrendBucket {
  label: string;
  weekStart: string;
  completedCount: number;
}

export interface AnalyticsReport {
  summary: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    delayedProjects: number;
    projectCompletionRate: number;
    averageProjectProgress: number;
    totalMilestones: number;
    completedMilestones: number;
    milestoneCompletionRate: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    reviewBacklog: number;
    taskCompletionRate: number;
  };
  projectStatusDistribution: Record<ProjectStatus, number>;
  serviceLineDistribution: Record<ServiceLine, number>;
  taskStatusDistribution: Record<TaskStatus, number>;
  taskPriorityDistribution: Record<TaskPriority, number>;
  projectPerformance: ProjectPerformanceItem[];
  teamWorkload: WorkloadMemberItem[];
  completionTrend: CompletionTrendBucket[];
}

function isWithinDateRange(
  isoTimestampOrDate: string | null | undefined,
  dateFrom: string | null | undefined,
  dateTo: string | null | undefined
): boolean {
  if (!dateFrom && !dateTo) return true;
  const parsed = parseIsoDate(isoTimestampOrDate);
  if (!parsed) return false;
  const isoDay = parsed.toISOString().slice(0, 10);
  if (dateFrom && isoDay < dateFrom) return false;
  if (dateTo && isoDay > dateTo) return false;
  return true;
}

function getMondayIso(date: Date): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diff);
  return utc.toISOString().slice(0, 10);
}

/**
 * Pure server-side analytics aggregator.
 * Operates on separate RLS-authorized tables to avoid SQL join fan-out / duplicate counting.
 */
export function computeAnalyticsReport(params: {
  projects: AnalyticsProjectRow[];
  milestones: AnalyticsMilestoneRow[];
  tasks: AnalyticsTaskRow[];
  profiles: AnalyticsProfileRow[];
  filters?: AnalyticsFilterInput;
  now?: Date;
}): AnalyticsReport {
  const now = params.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const dateFrom = params.filters?.dateFrom || null;
  const dateTo = params.filters?.dateTo || null;
  const serviceLine =
    params.filters?.serviceLine && params.filters.serviceLine !== "all"
      ? params.filters.serviceLine
      : null;

  // 1. Filter projects (exclude archived, apply serviceLine & optional date range)
  const filteredProjects = params.projects.filter((p) => {
    if (p.status === "archived") return false;
    if (serviceLine && p.service_line !== serviceLine) return false;
    if (dateFrom || dateTo) {
      const anchorDate = p.target_end_date ?? p.created_at;
      if (!isWithinDateRange(anchorDate, dateFrom, dateTo)) return false;
    }
    return true;
  });

  const projectIdSet = new Set(filteredProjects.map((p) => p.id));

  // 2. Scope milestones & tasks strictly to filtered projects
  const filteredMilestones = params.milestones.filter((m) => projectIdSet.has(m.project_id));
  const filteredTasks = params.tasks.filter((t) => {
    if (!projectIdSet.has(t.project_id)) return false;
    if (dateFrom || dateTo) {
      const anchor = t.due_date ?? t.created_at;
      if (!isWithinDateRange(anchor, dateFrom, dateTo)) return false;
    }
    return true;
  });

  // 3. Distributions
  const projectStatusDistribution: Record<ProjectStatus, number> = {
    pending: 0,
    ongoing: 0,
    on_hold: 0,
    completed: 0,
    archived: 0,
  };
  const serviceLineDistribution: Record<ServiceLine, number> = {
    digital_foundations: 0,
    bespoke_experiences: 0,
    business_software: 0,
    automation_ai: 0,
    design_brand: 0,
    growth_support: 0,
  };
  const taskStatusDistribution: Record<TaskStatus, number> = {
    todo: 0,
    in_progress: 0,
    review: 0,
    completed: 0,
  };
  const taskPriorityDistribution: Record<TaskPriority, number> = {
    low: 0,
    medium: 0,
    high: 0,
    urgent: 0,
  };

  // Per-project milestone & task buckets
  const msByProject = new Map<string, { total: number; completed: number }>();
  let completedMilestones = 0;
  for (const ms of filteredMilestones) {
    const cur = msByProject.get(ms.project_id) ?? { total: 0, completed: 0 };
    cur.total += 1;
    if (ms.status === "completed") {
      cur.completed += 1;
      completedMilestones += 1;
    }
    msByProject.set(ms.project_id, cur);
  }

  const tasksByProject = new Map<string, { total: number; completed: number; overdue: number }>();
  const workloadByUser = new Map<
    string,
    { total: number; open: number; review: number; completed: number; overdue: number }
  >();

  let completedTasks = 0;
  let pendingTasks = 0;
  let overdueTasks = 0;
  let reviewBacklog = 0;

  for (const task of filteredTasks) {
    taskStatusDistribution[task.status] += 1;
    taskPriorityDistribution[task.priority] += 1;

    const overdue = isOverdue(task.due_date, task.status, now);

    const pBucket = tasksByProject.get(task.project_id) ?? { total: 0, completed: 0, overdue: 0 };
    pBucket.total += 1;
    if (task.status === "completed") {
      pBucket.completed += 1;
      completedTasks += 1;
    } else {
      pendingTasks += 1;
      if (task.status === "review") reviewBacklog += 1;
      if (overdue) {
        pBucket.overdue += 1;
        overdueTasks += 1;
      }
    }
    tasksByProject.set(task.project_id, pBucket);

    if (task.assignee_id) {
      const uBucket = workloadByUser.get(task.assignee_id) ?? {
        total: 0,
        open: 0,
        review: 0,
        completed: 0,
        overdue: 0,
      };
      uBucket.total += 1;
      if (task.status === "completed") {
        uBucket.completed += 1;
      } else {
        uBucket.open += 1;
        if (task.status === "review") uBucket.review += 1;
        if (overdue) uBucket.overdue += 1;
      }
      workloadByUser.set(task.assignee_id, uBucket);
    }
  }

  let activeProjects = 0;
  let completedProjects = 0;
  let delayedProjects = 0;
  let progressSum = 0;

  const projectPerformance: ProjectPerformanceItem[] = filteredProjects.map((p) => {
    projectStatusDistribution[p.status] += 1;
    serviceLineDistribution[p.service_line] += 1;
    progressSum += p.progress_percentage;

    if (p.status === "completed") {
      completedProjects += 1;
    } else {
      activeProjects += 1;
    }

    const tStats = tasksByProject.get(p.id) ?? { total: 0, completed: 0, overdue: 0 };
    const mStats = msByProject.get(p.id) ?? { total: 0, completed: 0 };
    const pastTargetDate = Boolean(p.target_end_date && p.target_end_date < todayIso);
    const isDelayed = p.status !== "completed" && (pastTargetDate || tStats.overdue > 0);
    if (isDelayed) delayedProjects += 1;

    return {
      id: p.id,
      code: p.code,
      name: p.name,
      service_line: p.service_line,
      status: p.status,
      target_end_date: p.target_end_date,
      progress_percentage: p.progress_percentage,
      total_tasks: tStats.total,
      completed_tasks: tStats.completed,
      overdue_tasks: tStats.overdue,
      total_milestones: mStats.total,
      completed_milestones: mStats.completed,
      is_delayed: isDelayed,
    };
  });

  // 4. Team Workload (active profiles with assignments or all active profiles)
  const teamWorkload: WorkloadMemberItem[] = params.profiles
    .filter((p) => p.is_active)
    .map((profile) => {
      const w = workloadByUser.get(profile.id) ?? {
        total: 0,
        open: 0,
        review: 0,
        completed: 0,
        overdue: 0,
      };
      return {
        user_id: profile.id,
        full_name: profile.full_name,
        role: profile.role,
        department: profile.department,
        total_assigned: w.total,
        open_tasks: w.open,
        in_review_tasks: w.review,
        completed_tasks: w.completed,
        overdue_tasks: w.overdue,
      };
    })
    .filter((w) => w.total_assigned > 0)
    .sort((a, b) => b.open_tasks - a.open_tasks || a.full_name.localeCompare(b.full_name));

  // 5. Weekly Completion Trend (last 6 calendar weeks ending at `now`)
  const trendMap = new Map<string, number>();
  const weeks: { weekStart: string; label: string }[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i * 7));
    const weekStart = getMondayIso(d);
    if (!trendMap.has(weekStart)) {
      trendMap.set(weekStart, 0);
      const labelDate = parseIsoDate(weekStart)!;
      const label = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(labelDate);
      weeks.push({ weekStart, label });
    }
  }

  for (const task of filteredTasks) {
    if (task.status !== "completed" || !task.completed_at) continue;
    const completedDate = parseIsoDate(task.completed_at);
    if (!completedDate) continue;
    const weekStart = getMondayIso(completedDate);
    if (trendMap.has(weekStart)) {
      trendMap.set(weekStart, (trendMap.get(weekStart) ?? 0) + 1);
    }
  }

  const completionTrend: CompletionTrendBucket[] = weeks.map((w) => ({
    weekStart: w.weekStart,
    label: w.label,
    completedCount: trendMap.get(w.weekStart) ?? 0,
  }));

  const totalProjects = filteredProjects.length;
  const totalMilestones = filteredMilestones.length;
  const totalTasks = filteredTasks.length;

  return {
    summary: {
      totalProjects,
      activeProjects,
      completedProjects,
      delayedProjects,
      projectCompletionRate:
        totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0,
      averageProjectProgress: totalProjects > 0 ? Math.round(progressSum / totalProjects) : 0,
      totalMilestones,
      completedMilestones,
      milestoneCompletionRate:
        totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      reviewBacklog,
      taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    },
    projectStatusDistribution,
    serviceLineDistribution,
    taskStatusDistribution,
    taskPriorityDistribution,
    projectPerformance,
    teamWorkload,
    completionTrend,
  };
}

import {
  computeAnalyticsReport,
  type AnalyticsMilestoneRow,
  type AnalyticsProfileRow,
  type AnalyticsProjectRow,
  type AnalyticsTaskRow,
  type CompletionTrendBucket,
  type WorkloadMemberItem,
} from "@/lib/utils/analytics-engine";
import { computeDashboardMetrics, type DashboardMetrics } from "@/lib/utils/dashboard-metrics";
import { isDueSoon, isOverdue } from "@/lib/utils/dates";
import type { DashboardDeadlineItem, DashboardProjectItem } from "@/lib/queries/dashboard";
import {
  INTERNSHIP_TEAMS,
  type InternshipTeam,
  type MilestoneStatus,
  type ProjectStatus,
  type TaskPriority,
  type TaskStatus,
  type UserDepartment,
  type UserRole,
} from "@/types/domain";

export interface RoleDashboardProjectInput extends AnalyticsProjectRow {
  assigned_teams?: InternshipTeam[];
  description?: string | null;
  objectives?: string | null;
  completed_at?: string | null;
  created_by?: string;
  updated_at?: string;
}

export interface RoleDashboardMilestoneInput extends AnalyticsMilestoneRow {
  title: string;
}

export interface RoleDashboardProfileInput extends AnalyticsProfileRow {
  email?: string;
  team?: InternshipTeam | null;
}

export interface TeamOverviewSummaryItem {
  team: InternshipTeam;
  leaders: { id: string; full_name: string }[];
  members: { id: string; full_name: string; role: UserRole }[];
  totalActive: number;
  assignedProjectsCount: number;
  openTasks: number;
  overdueTasks: number;
}

export interface PersonalTeamInfo {
  team: InternshipTeam | null;
  leaders: { id: string; full_name: string; department: UserDepartment }[];
  teammates: { id: string; full_name: string; role: UserRole; department: UserDepartment }[];
}

export interface RoleDashboardMemberLink {
  project_id: string;
  user_id: string;
  is_lead?: boolean;
}

export interface UpcomingMilestoneItem {
  id: string;
  project_id: string;
  project_code: string;
  project_name: string;
  title: string;
  status: MilestoneStatus;
  due_date: string | null;
  progress_percentage: number;
  is_overdue: boolean;
}

export interface ReviewQueueTaskItem {
  id: string;
  project_id: string;
  project_code: string;
  project_name: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  is_overdue: boolean;
  assignee_name: string | null;
  canApprove: boolean;
}

export interface MemberPriorityTaskItem {
  id: string;
  project_id: string;
  project_code: string;
  project_name: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  is_overdue: boolean;
  is_due_soon: boolean;
}

export interface MemberAssignedProjectItem {
  id: string;
  code: string;
  name: string;
  status: ProjectStatus;
  target_end_date: string | null;
  progress_percentage: number;
  my_open_tasks: number;
  my_overdue_tasks: number;
  my_completed_tasks: number;
}

export interface AdminAccountSummary {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  unassignedTeamUsers: number;
  roleCounts: Record<UserRole, number>;
  departmentCounts: Record<UserDepartment, number>;
}

export interface AdminOrgComputation {
  metrics: DashboardMetrics;
  delayedProjects: number;
  taskCompletionRate: number;
  accounts: AdminAccountSummary;
  teamOverview: TeamOverviewSummaryItem[];
  projectStatusDistribution: Record<ProjectStatus, number>;
  completionTrend: CompletionTrendBucket[];
  deadlineAlerts: DashboardDeadlineItem[];
}

export interface PmOperationsComputation {
  metrics: DashboardMetrics;
  delayedProjects: number;
  totalMilestones: number;
  completedMilestones: number;
  milestoneCompletionRate: number;
  upcomingMilestones: UpcomingMilestoneItem[];
  teamOverview: TeamOverviewSummaryItem[];
  teamWorkload: WorkloadMemberItem[];
  deadlineAlerts: DashboardDeadlineItem[];
}

export interface TeamLeaderExecutionComputation {
  metrics: DashboardMetrics;
  taskCompletionRate: number;
  taskStatusDistribution: Record<TaskStatus, number>;
  reviewQueue: ReviewQueueTaskItem[];
  teamWorkload: WorkloadMemberItem[];
  myTeamInfo: PersonalTeamInfo;
  deadlineAlerts: DashboardDeadlineItem[];
}

export interface MemberPersonalComputation {
  myTotalTasks: number;
  myOpenTasks: number;
  myInProgressTasks: number;
  myInReviewTasks: number;
  myCompletedTasks: number;
  myOverdueTasks: number;
  myDueSoonTasks: number;
  myCompletionRate: number;
  priorityTasks: MemberPriorityTaskItem[];
  myDeadlineAlerts: DashboardDeadlineItem[];
  assignedProjects: MemberAssignedProjectItem[];
  myTeamInfo: PersonalTeamInfo;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function buildDeadlineAlerts(
  projects: Pick<AnalyticsProjectRow, "id" | "code" | "name">[],
  tasks: Pick<
    AnalyticsTaskRow,
    "id" | "project_id" | "title" | "status" | "priority" | "assignee_id" | "due_date"
  >[],
  profileNameMap: Map<string, string>,
  now: Date = new Date(),
  limit = 6
): DashboardDeadlineItem[] {
  const projectMap = new Map(projects.map((p) => [p.id, p]));

  return tasks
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
    .slice(0, limit);
}

export function attachProjectTaskCounts<T extends Pick<AnalyticsProjectRow, "id">>(
  projects: T[],
  tasks: Pick<AnalyticsTaskRow, "project_id" | "status" | "due_date">[],
  now: Date = new Date()
): (T & { total_tasks: number; completed_tasks: number; overdue_tasks: number })[] {
  const countsMap = new Map<string, { total: number; completed: number; overdue: number }>();

  for (const task of tasks) {
    const cur = countsMap.get(task.project_id) ?? { total: 0, completed: 0, overdue: 0 };
    cur.total += 1;
    if (task.status === "completed") {
      cur.completed += 1;
    } else if (isOverdue(task.due_date, task.status, now)) {
      cur.overdue += 1;
    }
    countsMap.set(task.project_id, cur);
  }

  return projects.map((project) => {
    const counts = countsMap.get(project.id) ?? { total: 0, completed: 0, overdue: 0 };
    return {
      ...project,
      total_tasks: counts.total,
      completed_tasks: counts.completed,
      overdue_tasks: counts.overdue,
    };
  });
}

export function buildTeamOverviewSummaries(params: {
  profiles: RoleDashboardProfileInput[];
  projects: RoleDashboardProjectInput[];
  tasks: AnalyticsTaskRow[];
  now?: Date;
}): TeamOverviewSummaryItem[] {
  const now = params.now ?? new Date();
  const activeProfiles = params.profiles.filter((p) => p.is_active);
  const userTeamMap = new Map<string, InternshipTeam | null>(
    activeProfiles.map((p) => [p.id, p.team ?? null])
  );

  return INTERNSHIP_TEAMS.map((teamKey) => {
    const teamProfiles = activeProfiles.filter((p) => p.team === teamKey);
    const leaders = teamProfiles
      .filter((p) => p.role === "team_leader")
      .map((p) => ({ id: p.id, full_name: p.full_name }));
    const members = teamProfiles
      .filter((p) => p.role !== "team_leader")
      .map((p) => ({ id: p.id, full_name: p.full_name, role: p.role }));

    const assignedProjectsCount = params.projects.filter(
      (proj) => proj.status !== "archived" && (proj.assigned_teams ?? []).includes(teamKey)
    ).length;

    let openTasks = 0;
    let overdueTasks = 0;
    for (const task of params.tasks) {
      if (task.status === "completed" || !task.assignee_id) continue;
      if (userTeamMap.get(task.assignee_id) === teamKey) {
        openTasks += 1;
        if (isOverdue(task.due_date, task.status, now)) {
          overdueTasks += 1;
        }
      }
    }

    return {
      team: teamKey,
      leaders,
      members,
      totalActive: teamProfiles.length,
      assignedProjectsCount,
      openTasks,
      overdueTasks,
    };
  });
}

export function buildPersonalTeamInfo(params: {
  team: InternshipTeam | null | undefined;
  profiles: RoleDashboardProfileInput[];
}): PersonalTeamInfo {
  const team = params.team ?? null;
  if (!team) {
    return { team: null, leaders: [], teammates: [] };
  }

  const teamMembers = params.profiles.filter((p) => p.is_active && p.team === team);
  return {
    team,
    leaders: teamMembers
      .filter((p) => p.role === "team_leader")
      .map((p) => ({ id: p.id, full_name: p.full_name, department: p.department })),
    teammates: teamMembers
      .filter((p) => p.role !== "team_leader")
      .map((p) => ({
        id: p.id,
        full_name: p.full_name,
        role: p.role,
        department: p.department,
      })),
  };
}

/**
 * Computes Admin Organization Control Center metrics from RLS-visible datasets.
 */
export function computeAdminOrgSummary(params: {
  profiles: RoleDashboardProfileInput[];
  projects: RoleDashboardProjectInput[];
  tasks: AnalyticsTaskRow[];
  now?: Date;
}): AdminOrgComputation {
  const now = params.now ?? new Date();
  const activeProfiles = params.profiles.filter((p) => p.is_active);
  const profileNameMap = new Map(params.profiles.map((p) => [p.id, p.full_name]));

  const roleCounts: Record<UserRole, number> = {
    admin: 0,
    project_manager: 0,
    team_leader: 0,
    member: 0,
  };
  const departmentCounts: Record<UserDepartment, number> = {
    management: 0,
    project_management: 0,
    engineering: 0,
    design: 0,
    operations: 0,
    general: 0,
  };

  let unassignedTeamUsers = 0;
  for (const profile of activeProfiles) {
    roleCounts[profile.role] += 1;
    departmentCounts[profile.department] += 1;
    if (!profile.team) {
      unassignedTeamUsers += 1;
    }
  }

  const metrics = computeDashboardMetrics(params.projects, params.tasks, now);
  const analytics = computeAnalyticsReport({
    projects: params.projects,
    milestones: [],
    tasks: params.tasks,
    profiles: activeProfiles,
    now,
  });

  return {
    metrics,
    delayedProjects: analytics.summary.delayedProjects,
    taskCompletionRate: analytics.summary.taskCompletionRate,
    accounts: {
      totalUsers: params.profiles.length,
      activeUsers: activeProfiles.length,
      inactiveUsers: params.profiles.length - activeProfiles.length,
      unassignedTeamUsers,
      roleCounts,
      departmentCounts,
    },
    teamOverview: buildTeamOverviewSummaries({
      profiles: params.profiles,
      projects: params.projects,
      tasks: params.tasks,
      now,
    }),
    projectStatusDistribution: analytics.projectStatusDistribution,
    completionTrend: analytics.completionTrend,
    deadlineAlerts: buildDeadlineAlerts(params.projects, params.tasks, profileNameMap, now, 6),
  };
}

/**
 * Computes Project Manager Operations metrics, upcoming milestones, and team workload.
 */
export function computePmOperationsSummary(params: {
  projects: RoleDashboardProjectInput[];
  milestones: RoleDashboardMilestoneInput[];
  tasks: AnalyticsTaskRow[];
  profiles: RoleDashboardProfileInput[];
  now?: Date;
}): PmOperationsComputation {
  const now = params.now ?? new Date();
  const activeProfiles = params.profiles.filter((p) => p.is_active);
  const profileNameMap = new Map(params.profiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(params.projects.map((p) => [p.id, p]));

  const metrics = computeDashboardMetrics(params.projects, params.tasks, now);
  const analytics = computeAnalyticsReport({
    projects: params.projects,
    milestones: params.milestones,
    tasks: params.tasks,
    profiles: activeProfiles,
    now,
  });

  const upcomingMilestones: UpcomingMilestoneItem[] = params.milestones
    .filter((m) => m.status !== "completed" && projectMap.has(m.project_id))
    .map((m) => {
      const project = projectMap.get(m.project_id)!;
      return {
        id: m.id,
        project_id: m.project_id,
        project_code: project.code,
        project_name: project.name,
        title: m.title,
        status: m.status,
        due_date: m.due_date,
        progress_percentage: m.progress_percentage,
        is_overdue: isOverdue(m.due_date, m.status, now),
      };
    })
    .sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return a.title.localeCompare(b.title);
    })
    .slice(0, 6);

  return {
    metrics,
    delayedProjects: analytics.summary.delayedProjects,
    totalMilestones: analytics.summary.totalMilestones,
    completedMilestones: analytics.summary.completedMilestones,
    milestoneCompletionRate: analytics.summary.milestoneCompletionRate,
    upcomingMilestones,
    teamOverview: buildTeamOverviewSummaries({
      profiles: params.profiles,
      projects: params.projects,
      tasks: params.tasks,
      now,
    }),
    teamWorkload: analytics.teamWorkload.slice(0, 6),
    deadlineAlerts: buildDeadlineAlerts(params.projects, params.tasks, profileNameMap, now, 6),
  };
}

/**
 * Computes Team Leader Execution metrics strictly scoped to assigned projects
 * and team members belonging to those assigned projects.
 */
export function computeTeamLeaderExecutionSummary(params: {
  currentUserId: string;
  currentUserTeam?: InternshipTeam | null;
  projects: RoleDashboardProjectInput[];
  projectMembers: RoleDashboardMemberLink[];
  tasks: AnalyticsTaskRow[];
  profiles: RoleDashboardProfileInput[];
  now?: Date;
}): TeamLeaderExecutionComputation {
  const now = params.now ?? new Date();
  const assignedProjectIds = new Set(params.projects.map((p) => p.id));
  const leaderMemberProjectIds = new Set(
    params.projectMembers
      .filter((m) => m.user_id === params.currentUserId && assignedProjectIds.has(m.project_id))
      .map((m) => m.project_id)
  );

  // Scope teammates strictly to users assigned to the Team Leader's visible projects
  const teamMemberIds = new Set(
    params.projectMembers
      .filter((m) => assignedProjectIds.has(m.project_id))
      .map((m) => m.user_id)
  );
  const scopedProfiles = params.profiles.filter(
    (p) => p.is_active && teamMemberIds.has(p.id)
  );
  const profileNameMap = new Map(params.profiles.map((p) => [p.id, p.full_name]));
  const projectMap = new Map(params.projects.map((p) => [p.id, p]));

  const scopedTasks = params.tasks.filter((t) => assignedProjectIds.has(t.project_id));
  const metrics = computeDashboardMetrics(params.projects, scopedTasks, now);

  const analytics = computeAnalyticsReport({
    projects: params.projects,
    milestones: [],
    tasks: scopedTasks,
    profiles: scopedProfiles,
    now,
  });

  const reviewQueue: ReviewQueueTaskItem[] = scopedTasks
    .filter((t) => t.status === "review")
    .map((t) => {
      const project = projectMap.get(t.project_id);
      return {
        id: t.id,
        project_id: t.project_id,
        project_code: project?.code ?? "—",
        project_name: project?.name ?? "Unknown Project",
        title: t.title,
        status: t.status,
        priority: t.priority,
        due_date: t.due_date,
        is_overdue: isOverdue(t.due_date, t.status, now),
        assignee_name: t.assignee_id ? (profileNameMap.get(t.assignee_id) ?? "Assigned") : null,
        canApprove: leaderMemberProjectIds.has(t.project_id),
      };
    })
    .sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return a.title.localeCompare(b.title);
    })
    .slice(0, 8);

  return {
    metrics,
    taskCompletionRate: analytics.summary.taskCompletionRate,
    taskStatusDistribution: analytics.taskStatusDistribution,
    reviewQueue,
    teamWorkload: analytics.teamWorkload.slice(0, 6),
    myTeamInfo: buildPersonalTeamInfo({
      team: params.currentUserTeam,
      profiles: params.profiles,
    }),
    deadlineAlerts: buildDeadlineAlerts(params.projects, scopedTasks, profileNameMap, now, 6),
  };
}

/**
 * Computes Team Member Personal Workspace metrics strictly filtered to `assignee_id === userId`.
 */
export function computeMemberPersonalSummary(params: {
  userId: string;
  userTeam?: InternshipTeam | null;
  projects: RoleDashboardProjectInput[];
  tasks: AnalyticsTaskRow[];
  profiles?: RoleDashboardProfileInput[];
  now?: Date;
}): MemberPersonalComputation {
  const now = params.now ?? new Date();
  const projectMap = new Map(params.projects.map((p) => [p.id, p]));

  // Strictly filter to tasks assigned to this member
  const myTasks = params.tasks.filter((t) => t.assignee_id === params.userId);

  let myOpenTasks = 0;
  let myInProgressTasks = 0;
  let myInReviewTasks = 0;
  let myCompletedTasks = 0;
  let myOverdueTasks = 0;
  let myDueSoonTasks = 0;

  const perProjectPersonal = new Map<
    string,
    { open: number; overdue: number; completed: number }
  >();

  for (const task of myTasks) {
    const pStats = perProjectPersonal.get(task.project_id) ?? {
      open: 0,
      overdue: 0,
      completed: 0,
    };

    if (task.status === "completed") {
      myCompletedTasks += 1;
      pStats.completed += 1;
    } else {
      myOpenTasks += 1;
      pStats.open += 1;
      if (task.status === "in_progress") myInProgressTasks += 1;
      if (task.status === "review") myInReviewTasks += 1;
      if (isOverdue(task.due_date, task.status, now)) {
        myOverdueTasks += 1;
        pStats.overdue += 1;
      } else if (isDueSoon(task.due_date, task.status, 7, now)) {
        myDueSoonTasks += 1;
      }
    }

    perProjectPersonal.set(task.project_id, pStats);
  }

  const myTotalTasks = myTasks.length;
  const myCompletionRate =
    myTotalTasks > 0 ? Math.round((myCompletedTasks / myTotalTasks) * 100) : 0;

  const priorityTasks: MemberPriorityTaskItem[] = myTasks
    .filter((t) => t.status !== "completed")
    .map((t) => {
      const project = projectMap.get(t.project_id);
      return {
        id: t.id,
        project_id: t.project_id,
        project_code: project?.code ?? "—",
        project_name: project?.name ?? "Unknown Project",
        title: t.title,
        status: t.status,
        priority: t.priority,
        due_date: t.due_date,
        is_overdue: isOverdue(t.due_date, t.status, now),
        is_due_soon: isDueSoon(t.due_date, t.status, 7, now),
      };
    })
    .sort((a, b) => {
      if (a.is_overdue !== b.is_overdue) return a.is_overdue ? -1 : 1;
      if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
      if (a.due_date) return -1;
      if (b.due_date) return 1;
      return a.title.localeCompare(b.title);
    })
    .slice(0, 8);

  const myDeadlineAlerts = buildDeadlineAlerts(
    params.projects,
    myTasks,
    new Map(),
    now,
    6
  );

  const assignedProjects: MemberAssignedProjectItem[] = params.projects
    .filter((p) => p.status !== "archived")
    .map((p) => {
      const counts = perProjectPersonal.get(p.id) ?? { open: 0, overdue: 0, completed: 0 };
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
        target_end_date: p.target_end_date,
        progress_percentage: p.progress_percentage,
        my_open_tasks: counts.open,
        my_overdue_tasks: counts.overdue,
        my_completed_tasks: counts.completed,
      };
    });

  return {
    myTotalTasks,
    myOpenTasks,
    myInProgressTasks,
    myInReviewTasks,
    myCompletedTasks,
    myOverdueTasks,
    myDueSoonTasks,
    myCompletionRate,
    priorityTasks,
    myDeadlineAlerts,
    assignedProjects,
    myTeamInfo: buildPersonalTeamInfo({
      team: params.userTeam,
      profiles: params.profiles ?? [],
    }),
  };
}

export type RoleDashboardProjectListItem = DashboardProjectItem;

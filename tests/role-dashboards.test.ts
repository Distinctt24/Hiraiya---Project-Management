import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getNavGroupsForRole, ROLE_WORKSPACE_META } from "@/components/layout/nav-items";
import {
  computeAdminOrgSummary,
  computeMemberPersonalSummary,
  computePmOperationsSummary,
  computeTeamLeaderExecutionSummary,
  type RoleDashboardMilestoneInput,
  type RoleDashboardProfileInput,
} from "@/lib/utils/role-dashboard-engine";
import type { AnalyticsProjectRow, AnalyticsTaskRow } from "@/lib/utils/analytics-engine";
import type { UserRole } from "@/types/domain";

const NOW = new Date("2026-12-16T12:00:00Z");

const SAMPLE_PROFILES: RoleDashboardProfileInput[] = [
  { id: "u-admin", full_name: "Distinctt", role: "admin", department: "management", is_active: true },
  { id: "u-pm", full_name: "Timothy", role: "project_manager", department: "project_management", is_active: true },
  { id: "u-lead", full_name: "Timanh", role: "team_leader", department: "engineering", is_active: true },
  { id: "u-member", full_name: "Christian", role: "member", department: "engineering", is_active: true },
  { id: "u-other", full_name: "Alex", role: "member", department: "design", is_active: true },
  { id: "u-inactive", full_name: "Former Staff", role: "member", department: "general", is_active: false },
];

const SAMPLE_PROJECTS: AnalyticsProjectRow[] = [
  {
    id: "p-1",
    code: "HIR-001",
    name: "Client Portal Revamp",
    service_line: "business_software",
    status: "ongoing",
    start_date: "2026-11-01",
    target_end_date: "2026-12-10", // delayed (past target_end_date, still ongoing)
    progress_percentage: 50,
    created_at: "2026-11-01T00:00:00Z",
  },
  {
    id: "p-2",
    code: "HIR-002",
    name: "Brand Identity Refresh",
    service_line: "design_brand",
    status: "completed",
    start_date: "2026-10-01",
    target_end_date: "2026-12-01",
    progress_percentage: 100,
    created_at: "2026-10-01T00:00:00Z",
  },
];

const SAMPLE_MILESTONES: RoleDashboardMilestoneInput[] = [
  {
    id: "m-1",
    project_id: "p-1",
    title: "Phase 1 Discovery",
    status: "completed",
    progress_percentage: 100,
    due_date: "2026-11-15",
  },
  {
    id: "m-2",
    project_id: "p-1",
    title: "Phase 2 API Integration",
    status: "in_progress",
    progress_percentage: 40,
    due_date: "2026-12-12", // overdue
  },
  {
    id: "m-3",
    project_id: "p-1",
    title: "Phase 3 QA Signoff",
    status: "not_started",
    progress_percentage: 0,
    due_date: "2026-12-22", // upcoming
  },
];

const SAMPLE_TASKS: AnalyticsTaskRow[] = [
  {
    id: "t-1",
    project_id: "p-1",
    milestone_id: "m-2",
    title: "Overdue low priority task",
    status: "in_progress",
    priority: "low",
    assignee_id: "u-member",
    due_date: "2026-12-10", // overdue
    completed_at: null,
    created_at: "2026-12-01T00:00:00Z",
  },
  {
    id: "t-2",
    project_id: "p-1",
    milestone_id: "m-2",
    title: "Urgent upcoming task",
    status: "todo",
    priority: "urgent",
    assignee_id: "u-member",
    due_date: "2026-12-19", // due soon
    completed_at: null,
    created_at: "2026-12-02T00:00:00Z",
  },
  {
    id: "t-3",
    project_id: "p-1",
    milestone_id: "m-2",
    title: "Submitted for review",
    status: "review",
    priority: "high",
    assignee_id: "u-member",
    due_date: "2026-12-20",
    completed_at: null,
    created_at: "2026-12-03T00:00:00Z",
  },
  {
    id: "t-4",
    project_id: "p-2",
    milestone_id: null,
    title: "Completed deliverable",
    status: "completed",
    priority: "medium",
    assignee_id: "u-member",
    due_date: "2026-12-01",
    completed_at: "2026-12-01T10:00:00Z",
    created_at: "2026-11-20T00:00:00Z",
  },
  {
    id: "t-5",
    project_id: "p-1",
    milestone_id: "m-2",
    title: "Colleague overdue task",
    status: "review",
    priority: "urgent",
    assignee_id: "u-other",
    due_date: "2026-12-11", // overdue + urgent
    completed_at: null,
    created_at: "2026-12-01T00:00:00Z",
  },
];

describe("Role-Specific Navigation & Workspace Identity", () => {
  it("provides distinct workspace badges and grouped navigation for all four roles", () => {
    const roles: UserRole[] = ["admin", "project_manager", "team_leader", "member"];
    const badges = new Set(roles.map((r) => ROLE_WORKSPACE_META[r].badgeLabel));
    expect(badges.size).toBe(4);

    const adminHrefs = getNavGroupsForRole("admin").flatMap((g) => g.items.map((i) => i.href));
    const pmHrefs = getNavGroupsForRole("project_manager").flatMap((g) => g.items.map((i) => i.href));
    const tlHrefs = getNavGroupsForRole("team_leader").flatMap((g) => g.items.map((i) => i.href));
    const memberHrefs = getNavGroupsForRole("member").flatMap((g) => g.items.map((i) => i.href));

    expect(adminHrefs).toContain("/analytics");
    expect(pmHrefs).toContain("/analytics");
    expect(tlHrefs).toContain("/analytics");
    expect(memberHrefs).not.toContain("/analytics");

    // Member lands pre-filtered on personal views
    expect(memberHrefs).toContain("/tasks?assignee=mine");
    expect(memberHrefs).toContain("/deadlines?scope=mine");
    expect(memberHrefs).toContain("/activity");
  });

  it("uses only valid implemented routes and supported query parameters across all role nav links", () => {
    const allowedBasePaths = new Set([
      "/",
      "/projects",
      "/tasks",
      "/deadlines",
      "/team",
      "/analytics",
      "/activity",
      "/notifications",
    ]);
    const allowedQueryPairs = new Set([
      "assignee=mine",
      "scope=mine",
      "status=review",
      "view=board",
    ]);

    const roles: UserRole[] = ["admin", "project_manager", "team_leader", "member"];
    for (const role of roles) {
      const items = getNavGroupsForRole(role).flatMap((g) => g.items);
      for (const item of items) {
        const [basePath, query] = item.href.split("?");
        expect(allowedBasePaths.has(basePath)).toBe(true);
        if (query) {
          for (const pair of query.split("&")) {
            expect(allowedQueryPairs.has(pair)).toBe(true);
          }
        }
      }
    }
  });
});

describe("Role-Specific Dashboard Computation Engine", () => {
  it("computes accurate Admin account, role, department, and portfolio metrics", () => {
    const result = computeAdminOrgSummary({
      profiles: SAMPLE_PROFILES,
      projects: SAMPLE_PROJECTS,
      tasks: SAMPLE_TASKS,
      now: NOW,
    });

    expect(result.accounts.totalUsers).toBe(6);
    expect(result.accounts.activeUsers).toBe(5);
    expect(result.accounts.inactiveUsers).toBe(1);
    expect(result.accounts.roleCounts.admin).toBe(1);
    expect(result.accounts.roleCounts.project_manager).toBe(1);
    expect(result.accounts.roleCounts.team_leader).toBe(1);
    expect(result.accounts.roleCounts.member).toBe(2); // inactive excluded
    expect(result.accounts.departmentCounts.engineering).toBe(2);
    expect(result.accounts.departmentCounts.general).toBe(0); // inactive excluded
    expect(result.delayedProjects).toBe(1);
    expect(result.taskCompletionRate).toBe(20); // 1 of 5
  });

  it("computes accurate Project Manager milestone completion, ordering, and workload", () => {
    const result = computePmOperationsSummary({
      projects: SAMPLE_PROJECTS,
      milestones: SAMPLE_MILESTONES,
      tasks: SAMPLE_TASKS,
      profiles: SAMPLE_PROFILES,
      now: NOW,
    });

    expect(result.totalMilestones).toBe(3);
    expect(result.completedMilestones).toBe(1);
    expect(result.milestoneCompletionRate).toBe(33);
    expect(result.upcomingMilestones.map((m) => m.id)).toEqual(["m-2", "m-3"]);
    expect(result.upcomingMilestones[0].is_overdue).toBe(true);
    expect(result.delayedProjects).toBe(1);
    expect(result.teamWorkload.length).toBeGreaterThan(0);
  });

  it("scopes Team Leader review queue and team workload strictly to assigned project members", () => {
    const assignedProjects = [SAMPLE_PROJECTS[0]]; // only p-1
    const projectMembers = [
      { project_id: "p-1", user_id: "u-lead", is_lead: true },
      { project_id: "p-1", user_id: "u-member", is_lead: false },
    ];

    const result = computeTeamLeaderExecutionSummary({
      currentUserId: "u-lead",
      projects: assignedProjects,
      projectMembers,
      tasks: SAMPLE_TASKS,
      profiles: SAMPLE_PROFILES,
      now: NOW,
    });

    // Review queue only contains p-1 tasks in review, overdue+urgent first
    expect(result.reviewQueue.map((t) => t.id)).toEqual(["t-5", "t-3"]);
    expect(result.reviewQueue.every((t) => t.canApprove)).toBe(true);

    // Workload strictly scoped to members of p-1 (u-lead, u-member) — excludes u-admin, u-pm, u-other
    const workloadIds = result.teamWorkload.map((w) => w.user_id);
    expect(workloadIds).toContain("u-member");
    expect(workloadIds).not.toContain("u-admin");
    expect(workloadIds).not.toContain("u-pm");
    expect(workloadIds).not.toContain("u-other");

    // If Team Leader is NOT in project_members for p-1, canApprove must be false
    const nonMemberResult = computeTeamLeaderExecutionSummary({
      currentUserId: "u-lead",
      projects: assignedProjects,
      projectMembers: [{ project_id: "p-1", user_id: "u-member", is_lead: false }],
      tasks: SAMPLE_TASKS,
      profiles: SAMPLE_PROFILES,
      now: NOW,
    });
    expect(nonMemberResult.reviewQueue.every((t) => t.canApprove === false)).toBe(true);
  });

  it("restricts Member KPIs, priority tasks, and deadlines strictly to assignee_id === userId", () => {
    const result = computeMemberPersonalSummary({
      userId: "u-member",
      projects: SAMPLE_PROJECTS,
      tasks: SAMPLE_TASKS,
      now: NOW,
    });

    // t-5 belongs to u-other and MUST NOT appear anywhere in u-member's personal summary
    expect(result.myTotalTasks).toBe(4);
    expect(result.myOpenTasks).toBe(3);
    expect(result.myInProgressTasks).toBe(1);
    expect(result.myInReviewTasks).toBe(1);
    expect(result.myCompletedTasks).toBe(1);
    expect(result.myOverdueTasks).toBe(1);
    expect(result.myDueSoonTasks).toBe(2);
    expect(result.myCompletionRate).toBe(25);

    // Priority order: Overdue (t-1) -> Urgent (t-2) -> High (t-3); excludes completed (t-4) & colleague (t-5)
    expect(result.priorityTasks.map((t) => t.id)).toEqual(["t-1", "t-2", "t-3"]);
    expect(result.myDeadlineAlerts.map((d) => d.id)).not.toContain("t-5");
    expect(result.myDeadlineAlerts[0].id).toBe("t-1");
  });
});

describe("Dashboard Security & Dispatch Static Guardrails", () => {
  const root = process.cwd();

  it("enforces server-side 4-role dispatch in page.tsx and never uses service-role client in dashboard queries", () => {
    const pageSrc = readFileSync(path.join(root, "src/app/(dashboard)/page.tsx"), "utf8");
    const loaderSrc = readFileSync(path.join(root, "src/lib/queries/dashboard-roles.ts"), "utf8");

    expect(pageSrc).toContain('case "admin"');
    expect(pageSrc).toContain('case "project_manager"');
    expect(pageSrc).toContain('case "team_leader"');
    expect(pageSrc).toContain('case "member"');
    expect(pageSrc).toContain("AccessDeniedBanner");

    expect(loaderSrc).toContain("createSupabaseServerClient");
    expect(loaderSrc).not.toContain("createSupabaseAdminClient");
    expect(loaderSrc).not.toContain("SUPABASE_SECRET_KEY");
  });

  it("prevents Member dashboard from linking to Analytics, Project Registration, CSV export, or task completion approval", () => {
    const memberViewSrc = readFileSync(
      path.join(root, "src/components/dashboard/roles/MemberDashboardView.tsx"),
      "utf8"
    );
    const priorityCardSrc = readFileSync(
      path.join(root, "src/components/dashboard/MyPriorityTasksCard.tsx"),
      "utf8"
    );

    expect(memberViewSrc).not.toContain("/analytics");
    expect(memberViewSrc).not.toContain("/projects/new");
    expect(memberViewSrc).not.toContain("/api/reports/export");
    expect(priorityCardSrc).toContain("canApproveCompletion={false}");
  });
});

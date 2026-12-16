import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildPersonalTeamInfo,
  buildTeamOverviewSummaries,
  type RoleDashboardProfileInput,
  type RoleDashboardProjectInput,
} from "@/lib/utils/role-dashboard-engine";
import type { AnalyticsTaskRow } from "@/lib/utils/analytics-engine";
import { assignMemberSchema, createProjectSchema } from "@/lib/validations/project";
import { createTaskSchema, updateTaskSchema } from "@/lib/validations/task";
import { createUserSchema, updateUserAccountSchema } from "@/lib/validations/team";
import { formatTeamLabel, INTERNSHIP_TEAMS, TEAM_LABELS } from "@/types/domain";

const NOW = new Date("2026-12-16T12:00:00Z");

describe("Official 5-Team Structure & Validation", () => {
  it("defines exactly the five official HIRAIYA internship teams centrally", () => {
    expect(INTERNSHIP_TEAMS).toEqual(["kizuna", "kaizen", "hikari", "takumi", "mirai"]);
    expect(TEAM_LABELS.kizuna).toBe("Kizuna");
    expect(TEAM_LABELS.kaizen).toBe("Kaizen");
    expect(TEAM_LABELS.hikari).toBe("Hikari");
    expect(TEAM_LABELS.takumi).toBe("Takumi");
    expect(TEAM_LABELS.mirai).toBe("Mirai");
    expect(formatTeamLabel(null)).toBe("Unassigned");
  });

  it("accepts all 5 official teams or unassigned in user schemas and rejects arbitrary team names", () => {
    for (const team of INTERNSHIP_TEAMS) {
      const created = createUserSchema.safeParse({
        email: `${team}@hiraiya.com`,
        full_name: `User ${team}`,
        password: "StrongPassword123!",
        role: "member",
        department: "engineering",
        team,
        job_title: "Intern",
      });
      expect(created.success).toBe(true);
    }

    const unassigned = createUserSchema.safeParse({
      email: "unassigned@hiraiya.com",
      full_name: "Unassigned User",
      password: "StrongPassword123!",
      role: "member",
      department: "general",
      team: "",
      job_title: "",
    });
    expect(unassigned.success).toBe(true);
    if (unassigned.success) {
      expect(unassigned.data.team).toBeNull();
    }

    const invalidCreate = createUserSchema.safeParse({
      email: "bad@hiraiya.com",
      full_name: "Bad Team User",
      password: "StrongPassword123!",
      role: "member",
      department: "engineering",
      team: "alpha_team",
      job_title: "",
    });
    expect(invalidCreate.success).toBe(false);

    const invalidUpdate = updateUserAccountSchema.safeParse({
      user_id: "11111111-1111-4111-8111-111111111111",
      role: "member",
      department: "engineering",
      team: "shadow_squad",
      is_active: true,
    });
    expect(invalidUpdate.success).toBe(false);
  });

  it("validates assigned_teams and selected_team in project and task schemas", () => {
    const validProject = createProjectSchema.safeParse({
      code: "HIR-010",
      name: "Internship Portal",
      service_line: "business_software",
      status: "ongoing",
      assigned_teams: ["takumi", "kizuna"],
    });
    expect(validProject.success).toBe(true);

    const invalidProject = createProjectSchema.safeParse({
      code: "HIR-011",
      name: "Invalid Team Project",
      service_line: "business_software",
      status: "ongoing",
      assigned_teams: ["invalid_team"],
    });
    expect(invalidProject.success).toBe(false);

    const invalidAssign = assignMemberSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      user_id: "22222222-2222-4222-8222-222222222222",
      selected_team: "unknown",
    });
    expect(invalidAssign.success).toBe(false);

    const validTask = createTaskSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      title: "Build team widget",
      status: "todo",
      priority: "high",
      selected_team: "takumi",
      assignee_id: "22222222-2222-4222-8222-222222222222",
    });
    expect(validTask.success).toBe(true);

    const invalidTask = updateTaskSchema.safeParse({
      task_id: "33333333-3333-4333-8333-333333333333",
      project_id: "11111111-1111-4111-8111-111111111111",
      title: "Bad team task",
      status: "in_progress",
      priority: "medium",
      selected_team: "rogue_team",
    });
    expect(invalidTask.success).toBe(false);
  });
});

describe("Team-Aware Dashboard Aggregations & Isolation", () => {
  const profiles: RoleDashboardProfileInput[] = [
    { id: "u-lead-t", full_name: "Timanh", role: "team_leader", department: "engineering", team: "takumi", is_active: true },
    { id: "u-mem-t", full_name: "Christian", role: "member", department: "engineering", team: "takumi", is_active: true },
    { id: "u-mem-k", full_name: "Kizuna Intern", role: "member", department: "design", team: "kizuna", is_active: true },
    { id: "u-unassigned", full_name: "Distinctt", role: "admin", department: "management", team: null, is_active: true },
    { id: "u-inactive", full_name: "Inactive Intern", role: "member", department: "general", team: "takumi", is_active: false },
  ];

  const projects: RoleDashboardProjectInput[] = [
    {
      id: "p-1",
      code: "HIR-001",
      name: "Website Revamp",
      service_line: "business_software",
      status: "ongoing",
      assigned_teams: ["takumi"],
      start_date: "2026-11-01",
      target_end_date: "2026-12-30",
      progress_percentage: 25,
      created_at: "2026-11-01T00:00:00Z",
    },
  ];

  const tasks: AnalyticsTaskRow[] = [
    {
      id: "t-1",
      project_id: "p-1",
      milestone_id: null,
      title: "Overdue Takumi Task",
      status: "in_progress",
      priority: "high",
      assignee_id: "u-mem-t",
      due_date: "2026-12-10",
      completed_at: null,
      created_at: "2026-12-01T00:00:00Z",
    },
  ];

  it("summarizes all 5 teams accurately, handles empty teams cleanly, and excludes inactive accounts", () => {
    const overview = buildTeamOverviewSummaries({ profiles, projects, tasks, now: NOW });
    expect(overview).toHaveLength(5);

    const takumi = overview.find((t) => t.team === "takumi")!;
    expect(takumi.leaders.map((l) => l.id)).toEqual(["u-lead-t"]);
    expect(takumi.members.map((m) => m.id)).toEqual(["u-mem-t"]); // inactive excluded
    expect(takumi.totalActive).toBe(2);
    expect(takumi.assignedProjectsCount).toBe(1);
    expect(takumi.openTasks).toBe(1);
    expect(takumi.overdueTasks).toBe(1);

    const mirai = overview.find((t) => t.team === "mirai")!;
    expect(mirai.totalActive).toBe(0);
    expect(mirai.leaders).toHaveLength(0);
    expect(mirai.members).toHaveLength(0);
  });

  it("scopes personal team info strictly to the user's own team and handles unassigned safely", () => {
    const takumiInfo = buildPersonalTeamInfo({ team: "takumi", profiles });
    expect(takumiInfo.team).toBe("takumi");
    expect(takumiInfo.leaders.map((l) => l.id)).toEqual(["u-lead-t"]);
    expect(takumiInfo.teammates.map((m) => m.id)).toEqual(["u-mem-t"]);
    // Must not leak Kizuna or inactive users
    expect(takumiInfo.teammates.some((m) => m.id === "u-mem-k")).toBe(false);
    expect(takumiInfo.teammates.some((m) => m.id === "u-inactive")).toBe(false);

    const unassignedInfo = buildPersonalTeamInfo({ team: null, profiles });
    expect(unassignedInfo.team).toBeNull();
    expect(unassignedInfo.leaders).toHaveLength(0);
    expect(unassignedInfo.teammates).toHaveLength(0);
  });

  it("enforces server-side team membership validation in project and task actions", () => {
    const root = process.cwd();
    const projectActions = readFileSync(path.join(root, "src/actions/projects.ts"), "utf8");
    const taskActions = readFileSync(path.join(root, "src/actions/tasks.ts"), "utf8");
    const teamActions = readFileSync(path.join(root, "src/actions/team.ts"), "utf8");

    expect(teamActions).toContain("canManageUsers(actor)");
    expect(projectActions).toContain("targetProfile.team !== parsed.data.selected_team");
    expect(taskActions).toContain("targetProfile.team !== selected_team");
    expect(taskActions).toContain("assignedTeams.includes(targetProfile.team)");
  });
});

import { describe, expect, it } from "vitest";
import { computeAnalyticsReport } from "@/lib/utils/analytics-engine";
import { buildCsv, escapeCsvCell } from "@/lib/utils/csv";

describe("Analytics Engine & CSV Export", () => {
  const fixedNow = new Date("2026-12-15T12:00:00Z");

  it("handles empty datasets cleanly with zero NaN values", () => {
    const report = computeAnalyticsReport({
      projects: [],
      milestones: [],
      tasks: [],
      profiles: [],
      now: fixedNow,
    });

    expect(report.summary).toEqual({
      totalProjects: 0,
      activeProjects: 0,
      completedProjects: 0,
      delayedProjects: 0,
      projectCompletionRate: 0,
      averageProjectProgress: 0,
      totalMilestones: 0,
      completedMilestones: 0,
      milestoneCompletionRate: 0,
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      reviewBacklog: 0,
      taskCompletionRate: 0,
    });
    expect(report.projectPerformance).toEqual([]);
    expect(report.teamWorkload).toEqual([]);
    expect(report.completionTrend).toHaveLength(6);
  });

  it("computes accurate project, milestone, task, delayed, trend, and workload KPIs", () => {
    const projects = [
      {
        id: "p1",
        code: "HIR-001",
        name: "Ops Platform",
        service_line: "business_software" as const,
        status: "ongoing" as const,
        start_date: "2026-12-01",
        target_end_date: "2026-12-30",
        progress_percentage: 50,
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "p2",
        code: "HIR-002",
        name: "Brand Site",
        service_line: "digital_foundations" as const,
        status: "completed" as const,
        start_date: "2026-11-01",
        target_end_date: "2026-12-10",
        progress_percentage: 100,
        created_at: "2026-11-01T00:00:00Z",
      },
      {
        id: "p3",
        code: "HIR-003",
        name: "Archived Old",
        service_line: "business_software" as const,
        status: "archived" as const,
        start_date: "2026-01-01",
        target_end_date: "2026-02-01",
        progress_percentage: 100,
        created_at: "2026-01-01T00:00:00Z",
      },
    ];

    const milestones = [
      { id: "m1", project_id: "p1", status: "completed" as const, progress_percentage: 100, due_date: "2026-12-10" },
      { id: "m2", project_id: "p1", status: "in_progress" as const, progress_percentage: 0, due_date: "2026-12-28" },
      { id: "m3", project_id: "p2", status: "completed" as const, progress_percentage: 100, due_date: "2026-12-09" },
    ];

    const tasks = [
      {
        id: "t1",
        project_id: "p1",
        milestone_id: "m1",
        title: "Setup DB",
        status: "completed" as const,
        priority: "urgent" as const,
        assignee_id: "u1",
        due_date: "2026-12-10",
        completed_at: "2026-12-14T10:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
      },
      {
        id: "t2",
        project_id: "p1",
        milestone_id: "m2",
        title: "Overdue API",
        status: "in_progress" as const,
        priority: "high" as const,
        assignee_id: "u1",
        due_date: "2026-12-13", // overdue
        completed_at: null,
        created_at: "2026-12-05T00:00:00Z",
      },
      {
        id: "t3",
        project_id: "p1",
        milestone_id: "m2",
        title: "UI Review",
        status: "review" as const,
        priority: "medium" as const,
        assignee_id: "u2",
        due_date: "2026-12-20",
        completed_at: null,
        created_at: "2026-12-06T00:00:00Z",
      },
      {
        id: "t4",
        project_id: "p2",
        milestone_id: "m3",
        title: "Launch Site",
        status: "completed" as const,
        priority: "low" as const,
        assignee_id: "u2",
        due_date: "2026-12-09",
        completed_at: "2026-12-09T15:00:00Z",
        created_at: "2026-11-15T00:00:00Z",
      },
    ];

    const profiles = [
      { id: "u1", full_name: "Marco Santos", role: "member" as const, department: "engineering" as const, is_active: true },
      { id: "u2", full_name: "John Christian Lagarde", role: "member" as const, department: "design" as const, is_active: true },
    ];

    const report = computeAnalyticsReport({
      projects,
      milestones,
      tasks,
      profiles,
      now: fixedNow,
    });

    expect(report.summary.totalProjects).toBe(2); // archived excluded
    expect(report.summary.activeProjects).toBe(1);
    expect(report.summary.completedProjects).toBe(1);
    expect(report.summary.delayedProjects).toBe(1); // p1 has 1 overdue task
    expect(report.summary.projectCompletionRate).toBe(50);
    expect(report.summary.averageProjectProgress).toBe(75);
    expect(report.summary.totalMilestones).toBe(3);
    expect(report.summary.completedMilestones).toBe(2);
    expect(report.summary.milestoneCompletionRate).toBe(67);
    expect(report.summary.totalTasks).toBe(4);
    expect(report.summary.completedTasks).toBe(2);
    expect(report.summary.pendingTasks).toBe(2);
    expect(report.summary.overdueTasks).toBe(1);
    expect(report.summary.reviewBacklog).toBe(1);
    expect(report.summary.taskCompletionRate).toBe(50);

    // Team workload aggregation
    expect(report.teamWorkload).toHaveLength(2);
    const marco = report.teamWorkload.find((w) => w.user_id === "u1");
    expect(marco?.total_assigned).toBe(2);
    expect(marco?.open_tasks).toBe(1);
    expect(marco?.overdue_tasks).toBe(1);
    expect(marco?.completed_tasks).toBe(1);

    // Date-range & service-line filter test
    const filtered = computeAnalyticsReport({
      projects,
      milestones,
      tasks,
      profiles,
      filters: { serviceLine: "business_software", dateFrom: "2026-12-12", dateTo: "2026-12-31" },
      now: fixedNow,
    });
    expect(filtered.summary.totalProjects).toBe(1);
    expect(filtered.summary.totalTasks).toBe(2); // t2 (Dec 13) & t3 (Dec 20)
  });

  it("neutralizes spreadsheet formula injection and quotes commas in CSV export", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(escapeCsvCell("Design, Brand & UI")).toBe('"Design, Brand & UI"');

    const csv = buildCsv(["Code", "Name"], [["HIR-001", 'Project "Alpha", Phase 1']]);
    expect(csv).toBe('Code,Name\r\nHIR-001,"Project ""Alpha"", Phase 1"\r\n');
  });
});

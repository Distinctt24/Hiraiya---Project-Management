import { describe, expect, it } from "vitest";
import { computeDashboardMetrics } from "@/lib/utils/dashboard-metrics";

describe("computeDashboardMetrics", () => {
  const fixedNow = new Date("2026-12-15T12:00:00Z");

  it("handles empty projects and tasks cleanly without NaN", () => {
    const result = computeDashboardMetrics([], [], fixedNow);
    expect(result).toEqual({
      totalProjects: 0,
      ongoingProjects: 0,
      pendingProjects: 0,
      completedProjects: 0,
      onHoldProjects: 0,
      totalTasks: 0,
      openTasks: 0,
      inReviewTasks: 0,
      completedTasks: 0,
      overdueTasks: 0,
      dueSoonTasks: 0,
      averageProgress: 0,
    });
  });

  it("excludes archived projects and accurately counts statuses, overdue, due soon, and avg progress", () => {
    const projects = [
      { id: "p1", status: "ongoing" as const, progress_percentage: 50 },
      { id: "p2", status: "pending" as const, progress_percentage: 0 },
      { id: "p3", status: "completed" as const, progress_percentage: 100 },
      { id: "p4", status: "archived" as const, progress_percentage: 100 },
    ];

    const tasks = [
      { id: "t1", project_id: "p1", status: "completed" as const, due_date: "2026-12-10" }, // completed -> not overdue
      { id: "t2", project_id: "p1", status: "in_progress" as const, due_date: "2026-12-14" }, // overdue
      { id: "t3", project_id: "p1", status: "review" as const, due_date: "2026-12-18" }, // in review + due soon
      { id: "t4", project_id: "p2", status: "todo" as const, due_date: "2027-01-10" }, // open, not due soon
    ];

    const result = computeDashboardMetrics(projects, tasks, fixedNow);

    expect(result.totalProjects).toBe(3);
    expect(result.ongoingProjects).toBe(1);
    expect(result.pendingProjects).toBe(1);
    expect(result.completedProjects).toBe(1);
    expect(result.averageProgress).toBe(50); // (50 + 0 + 100) / 3 = 50
    expect(result.totalTasks).toBe(4);
    expect(result.openTasks).toBe(3);
    expect(result.inReviewTasks).toBe(1);
    expect(result.completedTasks).toBe(1);
    expect(result.overdueTasks).toBe(1);
    expect(result.dueSoonTasks).toBe(1);
  });
});

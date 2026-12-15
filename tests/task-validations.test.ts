import { describe, expect, it } from "vitest";
import { isDueSoon, isOverdue } from "@/lib/utils/dates";
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "@/lib/validations/task";

describe("Task Validation Schemas & Deadline Helpers", () => {
  const validProjectId = "22222222-2222-4222-8222-222222222201";
  const validUserId = "11111111-1111-4111-8111-111111111104";

  it("accepts valid task creation with optional fields normalized", () => {
    const res = createTaskSchema.safeParse({
      project_id: validProjectId,
      milestone_id: "",
      title: "Implement deadline monitor",
      description: "Build overdue and upcoming task views",
      status: "todo",
      priority: "urgent",
      assignee_id: validUserId,
      due_date: "2026-12-22",
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.milestone_id).toBeNull();
      expect(res.data.assignee_id).toBe(validUserId);
      expect(res.data.priority).toBe("urgent");
    }
  });

  it("rejects invalid task title, priority, status, or malformed due_date", () => {
    expect(
      createTaskSchema.safeParse({
        project_id: validProjectId,
        title: "A",
        priority: "medium",
      }).success
    ).toBe(false);

    expect(
      updateTaskSchema.safeParse({
        task_id: validProjectId,
        project_id: validProjectId,
        title: "Valid title",
        status: "invalid_stage",
        priority: "high",
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        project_id: validProjectId,
        title: "Bad date task",
        due_date: "12/25/2026",
      }).success
    ).toBe(false);

    expect(
      updateTaskStatusSchema.safeParse({
        task_id: "not-a-uuid",
        status: "review",
      }).success
    ).toBe(false);
  });

  it("accurately identifies overdue and due-soon deadlines", () => {
    const now = new Date("2026-12-15T12:00:00Z");

    // Past due & open -> overdue
    expect(isOverdue("2026-12-14", "in_progress", now)).toBe(true);
    // Past due & completed -> NOT overdue
    expect(isOverdue("2026-12-14", "completed", now)).toBe(false);
    // Due today -> NOT overdue, IS due soon
    expect(isOverdue("2026-12-15", "todo", now)).toBe(false);
    expect(isDueSoon("2026-12-15", "todo", 7, now)).toBe(true);
    // Due in 7 days -> due soon
    expect(isDueSoon("2026-12-22", "review", 7, now)).toBe(true);
    // Due in 8 days -> NOT due soon
    expect(isDueSoon("2026-12-23", "todo", 7, now)).toBe(false);
    // Completed -> never due soon
    expect(isDueSoon("2026-12-16", "completed", 7, now)).toBe(false);
  });
});

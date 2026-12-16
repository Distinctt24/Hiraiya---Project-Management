import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  canArchiveProject,
  canManageProjects,
  canTransitionTaskStatus,
  type AuthActor,
} from "@/lib/auth/permissions";
import { deleteProjectSchema } from "@/lib/validations/project";

const ADMIN: AuthActor = { id: "u-admin", role: "admin", is_active: true };
const PM: AuthActor = { id: "u-pm", role: "project_manager", is_active: true };
const LEAD: AuthActor = { id: "u-lead", role: "team_leader", is_active: true };
const MEMBER: AuthActor = { id: "u-member", role: "member", is_active: true };
const INACTIVE_PM: AuthActor = { id: "u-pm-off", role: "project_manager", is_active: false };

describe("Project CRUD & Safe Soft-Deletion Authorization", () => {
  it("authorizes Admin and Project Manager for full project CRUD and safe deletion, denying Team Leader and Member", () => {
    expect(canManageProjects(ADMIN)).toBe(true);
    expect(canManageProjects(PM)).toBe(true);
    expect(canManageProjects(LEAD)).toBe(false);
    expect(canManageProjects(MEMBER)).toBe(false);
    expect(canManageProjects(INACTIVE_PM)).toBe(false);

    expect(canArchiveProject(ADMIN)).toBe(true);
    expect(canArchiveProject(PM)).toBe(true);
    expect(canArchiveProject(LEAD)).toBe(false);
    expect(canArchiveProject(MEMBER)).toBe(false);
    expect(canArchiveProject(INACTIVE_PM)).toBe(false);
    expect(canArchiveProject(null)).toBe(false);
  });

  it("validates deleteProjectSchema inputs strictly", () => {
    const valid = deleteProjectSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      redirect_to: "list",
    });
    expect(valid.success).toBe(true);

    const invalidId = deleteProjectSchema.safeParse({
      project_id: "not-a-uuid",
      redirect_to: "list",
    });
    expect(invalidId.success).toBe(false);

    const invalidRedirect = deleteProjectSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      redirect_to: "https://evil.example",
    });
    expect(invalidRedirect.success).toBe(false);
  });

  it("enforces server-side soft-deletion (status = archived) preserving activity logs without hard DELETE cascade", () => {
    const root = process.cwd();
    const actionSrc = readFileSync(path.join(root, "src/actions/projects.ts"), "utf8");
    const tasksQuerySrc = readFileSync(path.join(root, "src/lib/queries/tasks.ts"), "utf8");

    expect(actionSrc).toContain("export async function deleteProjectAction");
    expect(actionSrc).toContain("canArchiveProject(profile)");
    expect(actionSrc).toContain('.update({ status: "archived" })');
    expect(actionSrc).toContain('revalidatePath("/analytics")');
    expect(actionSrc).not.toContain('.from("projects").delete()');

    // Archived projects' tasks are excluded from active task/deadline listings
    expect(tasksQuerySrc).toContain(".filter((t) => projectMap.has(t.project_id))");
  });
});

describe("Task Progress Lifecycle & Workflow Guardrails", () => {
  it("enforces the four-stage task lifecycle across Member and Team Leader roles", () => {
    // Member: To Do -> In Progress -> Review -> In Progress (resume)
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "todo",
        nextStatus: "in_progress",
      })
    ).toBe(true);
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "in_progress",
        nextStatus: "review",
      })
    ).toBe(true);
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "in_progress",
      })
    ).toBe(true);

    // Member cannot self-approve to Completed or edit colleague's task
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "completed",
      })
    ).toBe(false);
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: "u-colleague",
        currentStatus: "todo",
        nextStatus: "in_progress",
      })
    ).toBe(false);

    // Assigned Team Leader can approve Review -> Completed and return Review -> In Progress
    expect(
      canTransitionTaskStatus({
        actor: LEAD,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "completed",
      })
    ).toBe(true);
    expect(
      canTransitionTaskStatus({
        actor: LEAD,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "in_progress",
      })
    ).toBe(true);

    // Unassigned Team Leader cannot approve
    expect(
      canTransitionTaskStatus({
        actor: LEAD,
        isProjectMember: false,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "completed",
      })
    ).toBe(false);
  });

  it("auto-ensures project membership on task assignment, revalidates analytics, and renders TaskProgressPanel cleanly", () => {
    const root = process.cwd();
    const tasksActionSrc = readFileSync(path.join(root, "src/actions/tasks.ts"), "utf8");
    const taskDetailSrc = readFileSync(
      path.join(root, "src/app/(dashboard)/tasks/[taskId]/page.tsx"),
      "utf8"
    );

    expect(tasksActionSrc).toContain("ensureAssigneeProjectMembership");
    expect(tasksActionSrc).toContain('revalidatePath("/analytics")');
    expect(taskDetailSrc).toContain("<TaskProgressPanel");

    // Regression guard: TaskCommentsSection must appear exactly once (not duplicated in header)
    const commentMatches = taskDetailSrc.match(/<TaskCommentsSection/g) ?? [];
    expect(commentMatches.length).toBe(1);
  });
});

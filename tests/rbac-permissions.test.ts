import { describe, expect, it } from "vitest";
import { DASHBOARD_NAV_ITEMS } from "@/components/layout/nav-items";
import {
  canAccessAnalyticsAndReports,
  canApproveTaskCompletion,
  canDeleteProject,
  canManageMilestones,
  canManageProjects,
  canManageProjectTeam,
  canManageTasks,
  canManageUsers,
  canTransitionTaskStatus,
  canViewAllProjects,
  sanitizeRedirectPath,
  type AuthActor,
} from "@/lib/auth/permissions";

const ADMIN: AuthActor = { id: "u-admin", role: "admin", is_active: true };
const PM: AuthActor = { id: "u-pm", role: "project_manager", is_active: true };
const LEAD: AuthActor = { id: "u-lead", role: "team_leader", is_active: true };
const MEMBER: AuthActor = { id: "u-member", role: "member", is_active: true };
const INACTIVE_ADMIN: AuthActor = { id: "u-disabled", role: "admin", is_active: false };

describe("RBAC Role & Privilege Boundaries", () => {
  it("restricts user management and project hard-deletion strictly to active admins", () => {
    expect(canManageUsers(ADMIN)).toBe(true);
    expect(canManageUsers(PM)).toBe(false);
    expect(canManageUsers(LEAD)).toBe(false);
    expect(canManageUsers(MEMBER)).toBe(false);
    expect(canManageUsers(INACTIVE_ADMIN)).toBe(false);
    expect(canManageUsers(null)).toBe(false);

    expect(canDeleteProject(ADMIN)).toBe(true);
    expect(canDeleteProject(PM)).toBe(false);
    expect(canDeleteProject(LEAD)).toBe(false);
    expect(canDeleteProject(MEMBER)).toBe(false);
  });

  it("grants org-wide project visibility and creation only to Admin and Project Manager", () => {
    expect(canViewAllProjects(ADMIN)).toBe(true);
    expect(canViewAllProjects(PM)).toBe(true);
    expect(canViewAllProjects(LEAD)).toBe(false);
    expect(canViewAllProjects(MEMBER)).toBe(false);
    expect(canViewAllProjects(INACTIVE_ADMIN)).toBe(false);

    expect(canManageProjects(ADMIN)).toBe(true);
    expect(canManageProjects(PM)).toBe(true);
    expect(canManageProjects(LEAD)).toBe(false);
    expect(canManageProjects(MEMBER)).toBe(false);
  });

  it("scopes Team Leader management permissions strictly to assigned projects", () => {
    expect(canManageProjectTeam(LEAD, true)).toBe(true);
    expect(canManageProjectTeam(LEAD, false)).toBe(false);

    expect(canManageMilestones(LEAD, true)).toBe(true);
    expect(canManageMilestones(LEAD, false)).toBe(false);

    expect(canManageTasks(LEAD, true)).toBe(true);
    expect(canManageTasks(LEAD, false)).toBe(false);

    expect(canManageTasks(MEMBER, true)).toBe(false);
  });

  it("enforces task status transition rules and prevents member privilege escalation", () => {
    // Member updating own assigned task in assigned project: allowed up to Review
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

    // Member attempting to mark own task Completed -> DENIED
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "completed",
      })
    ).toBe(false);

    // Member attempting to reopen Completed task -> DENIED
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "completed",
        nextStatus: "in_progress",
      })
    ).toBe(false);

    // Member attempting to update another colleague's task -> DENIED
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: true,
        assigneeId: "u-other",
        currentStatus: "todo",
        nextStatus: "in_progress",
      })
    ).toBe(false);

    // Member removed from project attempting to update task -> DENIED
    expect(
      canTransitionTaskStatus({
        actor: MEMBER,
        isProjectMember: false,
        assigneeId: MEMBER.id,
        currentStatus: "todo",
        nextStatus: "in_progress",
      })
    ).toBe(false);

    // Assigned Team Leader approving Review -> Completed -> ALLOWED
    expect(canApproveTaskCompletion(LEAD, true)).toBe(true);
    expect(
      canTransitionTaskStatus({
        actor: LEAD,
        isProjectMember: true,
        assigneeId: MEMBER.id,
        currentStatus: "review",
        nextStatus: "completed",
      })
    ).toBe(true);

    // Unassigned Team Leader attempting to approve -> DENIED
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

  it("blocks open-redirect URLs in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/projects/123")).toBe("/projects/123");
    expect(sanitizeRedirectPath("/deadlines?filter=overdue")).toBe("/deadlines?filter=overdue");
    expect(sanitizeRedirectPath("https://evil.example/phish")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil.example")).toBe("/");
    expect(sanitizeRedirectPath("")).toBe("/");
    expect(sanitizeRedirectPath(null)).toBe("/");
  });

  it("enforces Option A analytics, CSV export, and sidebar visibility rules across all four roles", () => {
    expect(canAccessAnalyticsAndReports(ADMIN)).toBe(true);
    expect(canAccessAnalyticsAndReports(PM)).toBe(true);
    expect(canAccessAnalyticsAndReports(LEAD)).toBe(true);
    expect(canAccessAnalyticsAndReports(MEMBER)).toBe(false);
    expect(canAccessAnalyticsAndReports(INACTIVE_ADMIN)).toBe(false);
    expect(canAccessAnalyticsAndReports(null)).toBe(false);

    const visibleForRole = (role: AuthActor["role"]) =>
      DASHBOARD_NAV_ITEMS.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(role)
      ).map((item) => item.label);

    expect(visibleForRole("admin")).toContain("Analytics");
    expect(visibleForRole("project_manager")).toContain("Analytics");
    expect(visibleForRole("team_leader")).toContain("Analytics");
    expect(visibleForRole("member")).not.toContain("Analytics");

    // Member retains assigned-scope access to core operational modules including Activity
    expect(visibleForRole("member")).toEqual([
      "Dashboard",
      "Projects",
      "Tasks",
      "Deadlines",
      "Team",
      "Activity",
    ]);
  });
});

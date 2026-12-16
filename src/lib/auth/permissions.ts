import type { TaskStatus, UserRole } from "@/types/domain";

export interface AuthActor {
  id: string;
  role: UserRole;
  is_active: boolean;
}

export function isActiveActor(actor: AuthActor | null | undefined): actor is AuthActor {
  return Boolean(actor && actor.is_active);
}

export function isAdmin(actor: AuthActor | null | undefined): boolean {
  return isActiveActor(actor) && actor.role === "admin";
}

export function isAdminOrPm(actor: AuthActor | null | undefined): boolean {
  return isActiveActor(actor) && (actor.role === "admin" || actor.role === "project_manager");
}

export function canManageUsers(actor: AuthActor | null | undefined): boolean {
  return isAdmin(actor);
}

export function canViewAllProjects(actor: AuthActor | null | undefined): boolean {
  return isAdminOrPm(actor);
}

export function canAccessAnalyticsAndReports(actor: AuthActor | null | undefined): boolean {
  return (
    isActiveActor(actor) &&
    (actor.role === "admin" || actor.role === "project_manager" || actor.role === "team_leader")
  );
}

export function canManageProjects(actor: AuthActor | null | undefined): boolean {
  return isAdminOrPm(actor);
}

export function canDeleteProject(actor: AuthActor | null | undefined): boolean {
  return isAdmin(actor);
}

/**
 * Safe project deletion (soft-delete via status = 'archived') preserves immutable
 * activity_logs and is authorized for both Administrators and Project Managers.
 */
export function canArchiveProject(actor: AuthActor | null | undefined): boolean {
  return canManageProjects(actor);
}

export function canManageProjectTeam(
  actor: AuthActor | null | undefined,
  isProjectMember: boolean
): boolean {
  if (!isActiveActor(actor)) return false;
  if (isAdminOrPm(actor)) return true;
  return actor.role === "team_leader" && isProjectMember;
}

export function canManageMilestones(
  actor: AuthActor | null | undefined,
  isProjectMember: boolean
): boolean {
  return canManageProjectTeam(actor, isProjectMember);
}

export function canManageTasks(
  actor: AuthActor | null | undefined,
  isProjectMember: boolean
): boolean {
  return canManageProjectTeam(actor, isProjectMember);
}

export function canApproveTaskCompletion(
  actor: AuthActor | null | undefined,
  isProjectMember: boolean
): boolean {
  if (!isActiveActor(actor)) return false;
  if (isAdminOrPm(actor)) return true;
  return actor.role === "team_leader" && isProjectMember;
}

/**
 * Evaluates whether `actor` can transition a task from `currentStatus` to `nextStatus`.
 * Mirrors PostgreSQL RLS + `private.guard_member_task_update()` trigger rules.
 */
export function canTransitionTaskStatus(params: {
  actor: AuthActor | null | undefined;
  isProjectMember: boolean;
  assigneeId: string | null;
  currentStatus: TaskStatus;
  nextStatus: TaskStatus;
}): boolean {
  const { actor, isProjectMember, assigneeId, currentStatus, nextStatus } = params;
  if (!isActiveActor(actor)) return false;

  // Admin, PM, and assigned Team Leaders can move tasks across all statuses.
  if (canApproveTaskCompletion(actor, isProjectMember)) {
    return true;
  }

  // Standard members can only update their own assigned tasks inside assigned projects.
  if (!isProjectMember || assigneeId !== actor.id) {
    return false;
  }

  // Members cannot mark tasks Completed or reopen already-Completed tasks.
  if (currentStatus === "completed" || nextStatus === "completed") {
    return false;
  }

  return true;
}

/**
 * Sanitizes redirect targets (e.g., post-login / OAuth callback) to prevent open redirects.
 * Only permits relative internal paths starting with a single `/`.
 */
export function sanitizeRedirectPath(nextPath: string | null | undefined, fallback = "/"): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

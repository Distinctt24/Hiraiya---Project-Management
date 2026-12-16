import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckSquare, FolderKanban } from "lucide-react";
import { ProjectStatusBadge } from "@/components/projects/StatusBadges";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/TaskBadges";
import { EditUserAccountForm } from "@/components/team/EditUserAccountForm";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { canManageUsers } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getMemberProfileDetail } from "@/lib/queries/team";
import { formatShortDate } from "@/lib/utils/dates";
import { DEPARTMENT_LABELS, formatTeamLabel, USER_ROLE_LABELS } from "@/types/domain";

export const metadata: Metadata = {
  title: "Member Profile",
};

interface MemberProfilePageProps {
  params: Promise<{ userId: string }>;
}

export default async function MemberProfilePage({ params }: MemberProfilePageProps) {
  const { userId } = await params;
  const currentProfile = await requireAuthenticatedProfile();
  const detail = await getMemberProfileDetail(userId);

  if (!detail) {
    notFound();
  }

  const { member, assignedProjects, assignedTasks, workload } = detail;
  const isAdminUser = canManageUsers(currentProfile);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          href="/team"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition-colors hover:text-brand-slate"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Team Directory</span>
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={member.role === "admin" ? "slate" : "neutral"}>
                {USER_ROLE_LABELS[member.role]}
              </Badge>
              <Badge tone="neutral">{DEPARTMENT_LABELS[member.department]}</Badge>
              <Badge tone={member.team ? "orange" : "neutral"}>
                Team: {formatTeamLabel(member.team)}
              </Badge>
              <Badge tone={member.is_active ? "completed" : "overdue"}>
                {member.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-brand-slate">
              {member.full_name}
            </h1>
            <p className="text-sm text-text-muted">
              {member.job_title ? `${member.job_title} · ` : ""}
              {member.email}
            </p>
          </div>
        </div>
      </div>

      {/* Workload Summary */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Open Tasks
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-brand-slate">
              {workload.openTasks}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              In Review
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-brand-slate">
              {workload.inReviewTasks}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Overdue
            </p>
            <p
              className={`mt-2 text-2xl font-bold tabular-nums ${
                workload.overdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate"
              }`}
            >
              {workload.overdueTasks}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Completed
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-brand-slate">
              {workload.completedTasks}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Assigned Projects</CardTitle>
              <CardDescription>
                Projects shared with your authorization scope.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {assignedProjects.length === 0 ? (
                <EmptyState
                  icon={<FolderKanban className="h-5 w-5" />}
                  title="No visible project assignments"
                  description="Assigned projects accessible to your role will appear here."
                  className="py-7"
                />
              ) : (
                <ul className="divide-y divide-border-subtle/70">
                  {assignedProjects.map((project) => (
                    <li key={project.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/projects/${project.id}`}
                          className="flex items-center gap-2 text-sm font-semibold text-brand-slate hover:underline"
                        >
                          <span className="text-xs text-brand-orange">{project.code}</span>
                          <span>{project.name}</span>
                        </Link>
                        <div className="flex items-center gap-2">
                          {project.is_lead ? <Badge tone="orange">Lead</Badge> : null}
                          <ProjectStatusBadge status={project.status} />
                        </div>
                      </div>
                      <ProgressBar value={project.progress_percentage} size="sm" />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assigned Tasks</CardTitle>
              <CardDescription>Current deliverables owned by {member.full_name}.</CardDescription>
            </CardHeader>
            <CardContent>
              {assignedTasks.length === 0 ? (
                <EmptyState
                  icon={<CheckSquare className="h-5 w-5" />}
                  title="No visible assigned tasks"
                  description="Tasks assigned to this member will appear here."
                  className="py-7"
                />
              ) : (
                <ul className="divide-y divide-border-subtle/70">
                  {assignedTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                            {task.project_code}
                          </span>
                          <TaskPriorityBadge priority={task.priority} />
                        </div>
                        <Link
                          href={`/tasks/${task.id}`}
                          className="block truncate text-sm font-medium text-brand-slate hover:underline"
                        >
                          {task.title}
                        </Link>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <TaskStatusBadge status={task.status} />
                        <span
                          className={`text-xs tabular-nums ${
                            task.is_overdue
                              ? "font-semibold text-[var(--status-overdue-fg)]"
                              : "text-text-muted"
                          }`}
                        >
                          {formatShortDate(task.due_date)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5">
          {isAdminUser ? (
            <EditUserAccountForm member={member} isSelf={member.id === currentProfile.id} />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Account Summary</CardTitle>
                <CardDescription>
                  Role and account status are managed by HIRAIYA Administrators.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-text-secondary">
                <p>
                  <span className="font-semibold text-brand-slate">Role:</span>{" "}
                  {USER_ROLE_LABELS[member.role]}
                </p>
                <p>
                  <span className="font-semibold text-brand-slate">Department:</span>{" "}
                  {DEPARTMENT_LABELS[member.department]}
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

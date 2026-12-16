import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, CheckCircle2, Flag, Trash2, User } from "lucide-react";
import { deleteTaskAction } from "@/actions/tasks";
import { TaskCommentsSection } from "@/components/collaboration/TaskCommentsSection";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { TaskPriorityBadge, TaskStatusBadge } from "@/components/tasks/TaskBadges";
import { TaskForm } from "@/components/tasks/TaskForm";
import { TaskProgressPanel } from "@/components/tasks/TaskProgressPanel";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { canManageTasks, isAdmin } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getTaskComments } from "@/lib/queries/collaboration";
import { getTaskDetail } from "@/lib/queries/tasks";
import { formatDateTime, formatShortDate, isOverdue } from "@/lib/utils/dates";

export const metadata: Metadata = {
  title: "Task Detail",
};

interface TaskDetailPageProps {
  params: Promise<{ taskId: string }>;
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { taskId } = await params;
  const profile = await requireAuthenticatedProfile();
  const [detail, comments] = await Promise.all([
    getTaskDetail(taskId, profile.id),
    getTaskComments(taskId),
  ]);

  if (!detail) {
    notFound();
  }

  const {
    task,
    project,
    milestone,
    milestones,
    projectMembers,
    assigneeName,
    creatorName,
    activity,
    isCurrentUserMember,
  } = detail;

  const allowManage = canManageTasks(profile, isCurrentUserMember);
  const allowStatusUpdate = allowManage || (isCurrentUserMember && task.assignee_id === profile.id);
  const overdue = isOverdue(task.due_date, task.status);

  const activityItems = activity.map((a) => ({
    id: a.id,
    entity_type: a.entity_type,
    action: a.action,
    created_at: a.created_at,
    actor_name: a.actor_name,
    project_code: project.code,
    metadata:
      a.metadata && typeof a.metadata === "object" && !Array.isArray(a.metadata)
        ? (a.metadata as Record<string, unknown>)
        : {},
  }));

  async function handleDelete() {
    "use server";
    const fd = new FormData();
    fd.set("task_id", task.id);
    fd.set("project_id", project.id);
    fd.set("redirect_to", "project");
    await deleteTaskAction(fd);
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-text-muted">
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-brand-slate"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Tasks</span>
          </Link>
          <span>/</span>
          <Link
            href={`/projects/${project.id}`}
            className="font-semibold text-brand-orange hover:underline"
          >
            {project.code} · {project.name}
          </Link>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
              {overdue ? <Badge tone="overdue">Overdue</Badge> : null}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-brand-slate">{task.title}</h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                Assignee: {assigneeName ?? "Unassigned"}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Deadline: {formatShortDate(task.due_date)}
              </span>
              {milestone ? (
                <span className="inline-flex items-center gap-1.5">
                  <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                  Phase: {milestone.title}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <TaskStatusSelect
              taskId={task.id}
              currentStatus={task.status}
              canUpdateStatus={allowStatusUpdate}
              canApproveCompletion={allowManage}
            />

            {allowManage ? (
              <form action={handleDelete}>
                <Button type="submit" variant="danger" size="sm">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              </form>
            ) : null}
          </div>
        </div>
      </div>

      {/* Actionable Workflow & Progress Panel */}
      <TaskProgressPanel
        taskId={task.id}
        currentStatus={task.status}
        canUpdateStatus={allowStatusUpdate}
        canApproveCompletion={allowManage}
        isAssignee={task.assignee_id === profile.id}
      />

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Task Overview</CardTitle>
              <CardDescription>Created by {creatorName}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
                  Description
                </h2>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
                  {task.description || "No description provided for this task."}
                </p>
              </div>

              {task.completed_at ? (
                <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-medium text-green-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Completed on {formatDateTime(task.completed_at)}</span>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <TaskCommentsSection
            taskId={task.id}
            currentUserId={profile.id}
            isCurrentUserAdmin={isAdmin(profile)}
            comments={comments}
          />

          {allowManage ? (
            <Card>
              <CardHeader>
                <CardTitle>Edit &amp; Reassign Task</CardTitle>
                <CardDescription>
                  Update scope, priority, deadline, milestone link, or assignee.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TaskForm
                  mode="edit"
                  projectId={project.id}
                  projectAssignedTeams={project.assigned_teams ?? []}
                  task={task}
                  milestones={milestones}
                  assignees={projectMembers}
                />
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6 lg:col-span-5">
          <RecentActivityCard items={activityItems} />
        </div>
      </div>
    </div>
  );
}

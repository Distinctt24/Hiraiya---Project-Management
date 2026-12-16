"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckSquare, Plus, Trash2, X } from "lucide-react";
import { deleteTaskAction } from "@/actions/tasks";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskForm } from "@/components/tasks/TaskForm";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatShortDate, isOverdue } from "@/lib/utils/dates";
import type { MilestoneRow, ProfileRow, TaskRow } from "@/types/database";
import type { InternshipTeam } from "@/types/domain";

interface ProjectTaskItem extends TaskRow {
  assignee_name: string | null;
}

interface ProjectTasksSectionProps {
  projectId: string;
  projectAssignedTeams?: InternshipTeam[];
  currentUserId: string;
  tasks: ProjectTaskItem[];
  milestones: Pick<MilestoneRow, "id" | "title" | "sort_order">[];
  assignees: Pick<ProfileRow, "id" | "full_name" | "role" | "department" | "team">[];
  canManageTasks: boolean;
  isCurrentUserMember: boolean;
}

export function ProjectTasksSection({
  projectId,
  projectAssignedTeams = [],
  currentUserId,
  tasks,
  milestones,
  assignees,
  canManageTasks,
  isCurrentUserMember,
}: ProjectTasksSectionProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [isDeleting, startDelete] = useTransition();

  function handleDelete(taskId: string) {
    if (!window.confirm("Delete this task permanently? Project progress will be recalculated.")) {
      return;
    }
    const fd = new FormData();
    fd.set("task_id", taskId);
    fd.set("project_id", projectId);
    startDelete(async () => {
      await deleteTaskAction(fd);
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Project Tasks</CardTitle>
          <CardDescription>
            Create, assign, and transition deliverables through To Do, In Progress, Review, and
            Completed.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{tasks.length} total</Badge>
          {canManageTasks ? (
            <Button
              type="button"
              variant={showCreate ? "outline" : "primary"}
              size="sm"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showCreate ? "Close" : "Add Task"}</span>
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {canManageTasks && showCreate ? (
          <div className="rounded-lg border border-border-subtle bg-brand-cream-subtle/60 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-brand-orange">
              New Task
            </p>
            <TaskForm
              mode="create"
              projectId={projectId}
              projectAssignedTeams={projectAssignedTeams}
              milestones={milestones}
              assignees={assignees}
              onCancel={() => setShowCreate(false)}
            />
          </div>
        ) : null}

        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title="No tasks created yet"
            description="Add actionable tasks and assign them to team members to track project progress automatically."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {tasks.map((task) => {
              const overdue = isOverdue(task.due_date, task.status);
              const canUpdateStatus =
                canManageTasks || (isCurrentUserMember && task.assignee_id === currentUserId);

              return (
                <li
                  key={task.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="text-sm font-semibold text-brand-slate hover:underline"
                      >
                        {task.title}
                      </Link>
                      <TaskPriorityBadge priority={task.priority} />
                    </div>
                    <p className="text-xs text-text-muted">
                      {task.assignee_name ? `Assignee: ${task.assignee_name}` : "Unassigned"} ·{" "}
                      <span
                        className={
                          overdue ? "font-semibold text-[var(--status-overdue-fg)]" : undefined
                        }
                      >
                        {overdue ? "Overdue · " : "Due: "}
                        {formatShortDate(task.due_date)}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <TaskStatusSelect
                      taskId={task.id}
                      currentStatus={task.status}
                      canUpdateStatus={canUpdateStatus}
                      canApproveCompletion={canManageTasks}
                    />
                    {canManageTasks ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isDeleting}
                        onClick={() => handleDelete(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="text-text-muted hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

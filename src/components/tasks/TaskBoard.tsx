import Link from "next/link";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { canManageTasks } from "@/lib/auth/permissions";
import type { EnrichedTask } from "@/lib/queries/tasks";
import { formatShortDate } from "@/lib/utils/dates";
import type { ProfileRow } from "@/types/database";
import { TASK_STATUS_LABELS, type TaskStatus } from "@/types/domain";

const COLUMNS: TaskStatus[] = ["todo", "in_progress", "review", "completed"];

interface TaskBoardProps {
  tasks: EnrichedTask[];
  profile: ProfileRow;
  memberProjectIds: Set<string>;
}

export function TaskBoard({ tasks, profile, memberProjectIds }: TaskBoardProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((status) => {
        const colTasks = tasks.filter((t) => t.status === status);
        return (
          <section
            key={status}
            aria-label={TASK_STATUS_LABELS[status]}
            className="flex flex-col rounded-xl border border-border-subtle bg-brand-cream-subtle/70 p-3"
          >
            <header className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-brand-slate">
                {TASK_STATUS_LABELS[status]}
              </h2>
              <Badge tone="neutral">{colTasks.length}</Badge>
            </header>

            <div className="flex flex-1 flex-col gap-2.5">
              {colTasks.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border-subtle py-6 text-center text-xs text-text-muted">
                  No tasks
                </p>
              ) : (
                colTasks.map((task) => {
                  const isMember = memberProjectIds.has(task.project_id);
                  const canApprove = canManageTasks(profile, isMember);
                  const canUpdate = canApprove || (isMember && task.assignee_id === profile.id);

                  return (
                    <div
                      key={task.id}
                      className="space-y-2.5 rounded-lg border border-border-subtle bg-surface-card p-3.5 shadow-[0_1px_2px_rgba(53,77,92,0.04)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={`/projects/${task.project_id}`}
                          className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange hover:underline"
                        >
                          {task.project_code}
                        </Link>
                        <TaskPriorityBadge priority={task.priority} />
                      </div>

                      <Link
                        href={`/tasks/${task.id}`}
                        className="block text-sm font-semibold leading-snug text-brand-slate hover:underline"
                      >
                        {task.title}
                      </Link>

                      <div className="flex items-center justify-between text-xs text-text-muted">
                        <span className="truncate">
                          {task.assignee_name ?? "Unassigned"}
                        </span>
                        <span
                          className={`shrink-0 tabular-nums ${
                            task.is_overdue
                              ? "font-semibold text-[var(--status-overdue-fg)]"
                              : task.is_due_soon
                                ? "font-medium text-[var(--status-review-fg)]"
                                : ""
                          }`}
                        >
                          {formatShortDate(task.due_date)}
                        </span>
                      </div>

                      <div className="border-t border-border-subtle/70 pt-2">
                        <TaskStatusSelect
                          taskId={task.id}
                          currentStatus={task.status}
                          canUpdateStatus={canUpdate}
                          canApproveCompletion={canApprove}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

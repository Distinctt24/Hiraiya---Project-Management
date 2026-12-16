import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ReviewQueueTaskItem } from "@/lib/utils/role-dashboard-engine";
import { formatShortDate } from "@/lib/utils/dates";

interface ReviewQueueCardProps {
  items: ReviewQueueTaskItem[];
}

export function ReviewQueueCard({ items }: ReviewQueueCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Tasks Awaiting Review</CardTitle>
          <CardDescription>
            Deliverables submitted by your team ready for approval or revision.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2.5">
          <Badge tone={items.length > 0 ? "review" : "neutral"}>{items.length} pending</Badge>
          <Link
            href="/tasks?status=review"
            className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
          >
            View queue
          </Link>
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" />}
            title="Review queue is clear"
            description="When team members move tasks to Review on your assigned projects, they will appear here for approval."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/projects/${item.project_id}`}
                      className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange hover:underline"
                    >
                      {item.project_code}
                    </Link>
                    <TaskPriorityBadge priority={item.priority} />
                    {item.is_overdue ? <Badge tone="overdue">Overdue</Badge> : null}
                  </div>
                  <Link
                    href={`/tasks/${item.id}`}
                    className="block truncate text-sm font-semibold text-brand-slate hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-text-muted">
                    {item.assignee_name ? `Submitted by ${item.assignee_name}` : "Unassigned"} · Due{" "}
                    {formatShortDate(item.due_date)}
                  </p>
                </div>

                <div className="shrink-0">
                  <TaskStatusSelect
                    taskId={item.id}
                    currentStatus={item.status}
                    canUpdateStatus={item.canApprove}
                    canApproveCompletion={item.canApprove}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

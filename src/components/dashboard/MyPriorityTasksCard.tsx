import Link from "next/link";
import { CheckSquare } from "lucide-react";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { MemberPriorityTaskItem } from "@/lib/utils/role-dashboard-engine";
import { formatShortDate } from "@/lib/utils/dates";

interface MyPriorityTasksCardProps {
  items: MemberPriorityTaskItem[];
}

export function MyPriorityTasksCard({ items }: MyPriorityTasksCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>My Priority Tasks</CardTitle>
          <CardDescription>
            Your active deliverables ordered by overdue status, priority, and due date.
          </CardDescription>
        </div>
        <Link
          href="/tasks?assignee=mine"
          className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
        >
          All my tasks
        </Link>
      </CardHeader>

      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={<CheckSquare className="h-5 w-5" />}
            title="You're all caught up"
            description="Tasks assigned to you on your projects will appear here so you can update progress directly."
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
                    {item.is_overdue ? (
                      <Badge tone="overdue">Overdue</Badge>
                    ) : item.is_due_soon ? (
                      <Badge tone="review">Due Soon</Badge>
                    ) : null}
                  </div>
                  <Link
                    href={`/tasks/${item.id}`}
                    className="block truncate text-sm font-semibold text-brand-slate hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="text-xs text-text-muted">
                    {item.project_name} · Due {formatShortDate(item.due_date)}
                  </p>
                </div>

                <div className="shrink-0">
                  <TaskStatusSelect
                    taskId={item.id}
                    currentStatus={item.status}
                    canUpdateStatus={true}
                    canApproveCompletion={false}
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

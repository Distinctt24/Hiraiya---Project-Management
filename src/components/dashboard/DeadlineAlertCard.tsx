import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { DashboardDeadlineItem } from "@/lib/queries/dashboard";
import { formatShortDate } from "@/lib/utils/dates";
import { TASK_STATUS_LABELS } from "@/types/domain";

interface DeadlineAlertCardProps {
  items: DashboardDeadlineItem[];
  title?: string;
  description?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  showAssignee?: boolean;
}

export function DeadlineAlertCard({
  items,
  title = "Deadline Attention",
  description = "Overdue deliverables and tasks due within the next 7 days.",
  viewAllHref,
  viewAllLabel = "All deadlines",
  emptyTitle = "All deadlines are on track",
  emptyDescription = "There are no overdue tasks or urgent deadlines in the next 7 days.",
  showAssignee = true,
}: DeadlineAlertCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {viewAllHref ? (
          <Link
            href={viewAllHref}
            className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
          >
            {viewAllLabel}
          </Link>
        ) : null}
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-5 w-5" />}
            title={emptyTitle}
            description={emptyDescription}
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                      {item.project_code}
                    </span>
                    <span className="text-xs text-text-muted">· {TASK_STATUS_LABELS[item.status]}</span>
                  </div>
                  <Link
                    href={`/tasks/${item.id}`}
                    className="block truncate text-sm font-medium text-brand-slate hover:underline"
                  >
                    {item.title}
                  </Link>
                  {showAssignee ? (
                    <p className="text-xs text-text-muted">
                      {item.assignee_name ? `Assigned to ${item.assignee_name}` : "Unassigned"}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={item.is_overdue ? "overdue" : "review"}>
                    {item.is_overdue ? "Overdue" : "Due Soon"}
                  </Badge>
                  <span className="text-xs tabular-nums text-text-muted">
                    {formatShortDate(item.due_date)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

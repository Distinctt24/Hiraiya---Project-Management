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
}

export function DeadlineAlertCard({ items }: DeadlineAlertCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Deadline Attention</CardTitle>
        <CardDescription>Overdue deliverables and tasks due within the next 7 days.</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={<CalendarClock className="h-5 w-5" />}
            title="All deadlines are on track"
            description="There are no overdue tasks or urgent deadlines in the next 7 days."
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
                  <p className="text-xs text-text-muted">
                    {item.assignee_name ? `Assigned to ${item.assignee_name}` : "Unassigned"}
                  </p>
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

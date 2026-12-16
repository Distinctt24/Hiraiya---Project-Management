import Link from "next/link";
import { Flag } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { UpcomingMilestoneItem } from "@/lib/utils/role-dashboard-engine";
import { formatShortDate } from "@/lib/utils/dates";

interface UpcomingMilestonesCardProps {
  items: UpcomingMilestoneItem[];
}

export function UpcomingMilestonesCard({ items }: UpcomingMilestonesCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Upcoming Milestones</CardTitle>
          <CardDescription>Open delivery phases sorted by urgency and due date.</CardDescription>
        </div>
        <Link
          href="/projects"
          className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
        >
          All projects
        </Link>
      </CardHeader>

      <CardContent className="flex-1">
        {items.length === 0 ? (
          <EmptyState
            icon={<Flag className="h-5 w-5" />}
            title="No open milestones"
            description="Milestones registered on active projects will appear here with phase progress."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {items.map((item) => (
              <li key={item.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/projects/${item.project_id}`}
                      className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange hover:underline"
                    >
                      {item.project_code}
                    </Link>
                    <p className="truncate text-sm font-medium text-brand-slate">{item.title}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {item.is_overdue ? (
                      <Badge tone="overdue">Overdue</Badge>
                    ) : (
                      <Badge tone={item.status === "in_progress" ? "progress" : "todo"}>
                        {item.status === "in_progress" ? "In Progress" : "Not Started"}
                      </Badge>
                    )}
                    <span className="text-[11px] tabular-nums text-text-muted">
                      {formatShortDate(item.due_date)}
                    </span>
                  </div>
                </div>
                <ProgressBar value={item.progress_percentage} size="sm" />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

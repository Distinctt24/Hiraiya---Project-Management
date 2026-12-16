import Link from "next/link";
import { Activity } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { DashboardActivityItem } from "@/lib/queries/dashboard";
import { formatDateTime } from "@/lib/utils/dates";

interface RecentActivityCardProps {
  items: DashboardActivityItem[];
  title?: string;
  description?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
}

function describeActivity(item: DashboardActivityItem): string {
  const title =
    typeof item.metadata.title === "string"
      ? item.metadata.title
      : typeof item.metadata.name === "string"
        ? item.metadata.name
        : item.entity_type;

  if (item.action === "status_changed") {
    const toStatus = typeof item.metadata.to === "string" ? item.metadata.to.replace("_", " ") : "";
    return `moved "${title}" to ${toStatus}`;
  }
  if (item.action === "created") {
    return `created ${item.entity_type} "${title}"`;
  }
  return `${item.action.replaceAll("_", " ")} on ${title}`;
}

export function RecentActivityCard({
  items,
  title = "Recent Activity",
  description = "Immutable audit trail of project and task updates.",
  viewAllHref,
  viewAllLabel = "View all",
}: RecentActivityCardProps) {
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
            icon={<Activity className="h-5 w-5" />}
            title="No recorded activity yet"
            description="Project registrations, task assignments, and status updates will appear here."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {items.map((item) => (
              <li key={item.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                <p className="text-sm text-text-primary">
                  <span className="font-semibold text-brand-slate">{item.actor_name}</span>{" "}
                  <span className="text-text-secondary">{describeActivity(item)}</span>
                </p>
                <div className="flex items-center gap-2 text-xs text-text-muted">
                  {item.project_code ? (
                    <span className="font-semibold text-brand-orange">{item.project_code}</span>
                  ) : null}
                  <span>{formatDateTime(item.created_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

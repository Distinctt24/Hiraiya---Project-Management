import Link from "next/link";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { WorkloadMemberItem } from "@/lib/utils/analytics-engine";
import { DEPARTMENT_LABELS } from "@/types/domain";

interface TeamWorkloadCardProps {
  members: WorkloadMemberItem[];
  title?: string;
  description?: string;
  viewAllHref?: string;
  viewAllLabel?: string;
}

export function TeamWorkloadCard({
  members,
  title = "Team Workload Snapshot",
  description = "Active personnel ordered by open and overdue task volume.",
  viewAllHref = "/team",
  viewAllLabel = "Team directory",
}: TeamWorkloadCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Link
          href={viewAllHref}
          className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
        >
          {viewAllLabel}
        </Link>
      </CardHeader>

      <CardContent className="flex-1">
        {members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No assigned workload yet"
            description="Workload distribution will appear once tasks are assigned to active team members."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {members.map((member) => (
              <li
                key={member.user_id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    href={`/team/${member.user_id}`}
                    className="block truncate text-sm font-medium text-brand-slate hover:underline"
                  >
                    {member.full_name}
                  </Link>
                  <p className="text-xs text-text-muted">
                    {DEPARTMENT_LABELS[member.department]} · {member.completed_tasks} completed
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Badge tone="neutral">{member.open_tasks} open</Badge>
                  {member.overdue_tasks > 0 ? (
                    <Badge tone="overdue">{member.overdue_tasks} overdue</Badge>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

import Link from "next/link";
import { Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import type { TeamOverviewSummaryItem } from "@/lib/utils/role-dashboard-engine";
import { TEAM_LABELS } from "@/types/domain";

interface InternshipTeamsOverviewCardProps {
  teams: TeamOverviewSummaryItem[];
  title?: string;
  description?: string;
  unassignedCount?: number;
  showProjectLoad?: boolean;
}

export function InternshipTeamsOverviewCard({
  teams,
  title = "Internship Programme Teams (5)",
  description = "Personnel distribution, Team Leaders, and active delivery load across official teams.",
  unassignedCount,
  showProjectLoad = false,
}: InternshipTeamsOverviewCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex items-center gap-2.5">
          {typeof unassignedCount === "number" && unassignedCount > 0 ? (
            <Badge tone="neutral">{unassignedCount} unassigned</Badge>
          ) : null}
          <Link
            href="/team"
            className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
          >
            Team directory
          </Link>
        </div>
      </CardHeader>

      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {teams.map((item) => (
            <Link
              key={item.team}
              href={`/team?team=${item.team}`}
              className="group flex flex-col justify-between gap-3 rounded-lg border border-border-subtle bg-brand-cream-subtle/50 p-3.5 transition-colors hover:border-brand-slate/40 hover:bg-brand-cream-subtle"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-brand-slate group-hover:underline">
                    {TEAM_LABELS[item.team]}
                  </span>
                  <Badge tone={item.totalActive > 0 ? "orange" : "neutral"}>
                    {item.totalActive}
                  </Badge>
                </div>

                <div className="space-y-1 text-[11px] text-text-muted">
                  <p className="flex items-center gap-1 truncate">
                    <Shield className="h-3 w-3 shrink-0 text-brand-orange" aria-hidden="true" />
                    <span className="truncate">
                      {item.leaders.length > 0
                        ? item.leaders.map((l) => l.full_name).join(", ")
                        : "No leader yet"}
                    </span>
                  </p>
                  <p className="flex items-center gap-1">
                    <Users className="h-3 w-3 shrink-0 text-text-muted" aria-hidden="true" />
                    <span>
                      {item.members.length} member{item.members.length === 1 ? "" : "s"}
                    </span>
                  </p>
                </div>
              </div>

              {showProjectLoad ? (
                <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border-subtle/70 pt-2 text-[11px] tabular-nums">
                  <span className="text-text-secondary">
                    {item.assignedProjectsCount} proj · {item.openTasks} open
                  </span>
                  {item.overdueTasks > 0 ? (
                    <span className="font-semibold text-[var(--status-overdue-fg)]">
                      {item.overdueTasks} late
                    </span>
                  ) : null}
                </div>
              ) : null}
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

import { AlertTriangle, CheckCircle2, FolderKanban, ListChecks } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import type { DashboardMetrics } from "@/lib/utils/dashboard-metrics";

interface KpiGridProps {
  metrics: DashboardMetrics;
}

export function KpiGrid({ metrics }: KpiGridProps) {
  const cards = [
    {
      label: "Active Projects",
      value: metrics.totalProjects,
      subtext: `${metrics.ongoingProjects} ongoing · ${metrics.pendingProjects} pending · ${metrics.completedProjects} completed`,
      icon: FolderKanban,
      accentClass: "bg-brand-slate/10 text-brand-slate",
    },
    {
      label: "Open Tasks",
      value: metrics.openTasks,
      subtext: `${metrics.inReviewTasks} in review · ${metrics.completedTasks} completed`,
      icon: ListChecks,
      accentClass: "bg-blue-50 text-blue-700",
    },
    {
      label: "Overdue Tasks",
      value: metrics.overdueTasks,
      subtext:
        metrics.dueSoonTasks > 0
          ? `${metrics.dueSoonTasks} due within 7 days`
          : "No upcoming 7-day deadlines",
      icon: AlertTriangle,
      accentClass:
        metrics.overdueTasks > 0
          ? "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]"
          : "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]",
      valueClass: metrics.overdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate",
    },
    {
      label: "Avg. Delivery Progress",
      value: `${metrics.averageProgress}%`,
      subtext:
        metrics.totalProjects > 0
          ? `Across ${metrics.totalProjects} tracked project${metrics.totalProjects === 1 ? "" : "s"}`
          : "No projects tracked yet",
      icon: CheckCircle2,
      accentClass: "bg-brand-orange-soft text-brand-orange",
    },
  ];

  return (
    <section aria-label="Key delivery metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                  {item.label}
                </p>
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.accentClass}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-3 text-3xl font-bold tracking-tight tabular-nums ${
                  item.valueClass ?? "text-brand-slate"
                }`}
              >
                {item.value}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">{item.subtext}</p>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}

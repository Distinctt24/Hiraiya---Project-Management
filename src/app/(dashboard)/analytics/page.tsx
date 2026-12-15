import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  Flag,
  FolderKanban,
  Users,
} from "lucide-react";
import { CompletionTrendCard } from "@/components/analytics/CompletionTrendCard";
import { DistributionBarCard } from "@/components/analytics/DistributionBarCard";
import { ProjectStatusBadge } from "@/components/projects/StatusBadges";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canViewAllProjects } from "@/lib/auth/permissions";
import { requireRole } from "@/lib/auth/session";
import { getAnalyticsReport } from "@/lib/queries/analytics";
import { formatShortDate } from "@/lib/utils/dates";
import {
  DEPARTMENT_LABELS,
  SERVICE_LINE_LABELS,
  USER_ROLE_LABELS,
  type ServiceLine,
} from "@/types/domain";

export const metadata: Metadata = {
  title: "Analytics & Reports",
};

interface AnalyticsPageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    serviceLine?: string;
  }>;
}

export default async function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  const params = await searchParams;
  const profile = await requireRole(["admin", "project_manager", "team_leader"]);

  const dateFrom = params.from ?? "";
  const dateTo = params.to ?? "";
  const serviceLine = (params.serviceLine as ServiceLine | "all" | undefined) ?? "all";

  const report = await getAnalyticsReport({
    dateFrom: dateFrom || null,
    dateTo: dateTo || null,
    serviceLine,
  });

  const isOrgWide = canViewAllProjects(profile);
  const { summary } = report;

  function buildExportHref(type: "projects" | "tasks" | "delivery" | "workload") {
    const sp = new URLSearchParams({ type });
    if (dateFrom) sp.set("from", dateFrom);
    if (dateTo) sp.set("to", dateTo);
    if (serviceLine !== "all") sp.set("serviceLine", serviceLine);
    return `/api/reports/export?${sp.toString()}`;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Operational Intelligence
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Analytics &amp; Operational Reports
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {isOrgWide
              ? "Organization-wide project delivery health, task completion rates, and team workload visibility."
              : "Delivery performance and workload metrics scoped strictly to your assigned projects."}
          </p>
        </div>

        {/* CSV Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { type: "projects", label: "Projects CSV" },
              { type: "tasks", label: "Tasks CSV" },
              { type: "delivery", label: "Delivery Summary CSV" },
              { type: "workload", label: "Workload CSV" },
            ] as const
          ).map((exp) => (
            <a
              key={exp.type}
              href={buildExportHref(exp.type)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface-card px-3 text-xs font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle"
            >
              <Download className="h-3.5 w-3.5 text-brand-orange" aria-hidden="true" />
              <span>{exp.label}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Date-Range & Service Line Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-4">
              <label
                htmlFor="serviceLine"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Service Line
              </label>
              <select
                id="serviceLine"
                name="serviceLine"
                defaultValue={serviceLine}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary"
              >
                <option value="all">All Service Lines</option>
                {(Object.keys(SERVICE_LINE_LABELS) as ServiceLine[]).map((key) => (
                  <option key={key} value={key}>
                    {SERVICE_LINE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="from"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                From Date
              </label>
              <input
                id="from"
                name="from"
                type="date"
                defaultValue={dateFrom}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="to"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                To Date
              </label>
              <input
                id="to"
                name="to"
                type="date"
                defaultValue={dateTo}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary"
              />
            </div>

            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-brand-slate px-3 text-sm font-medium text-white hover:bg-brand-slate-dark cursor-pointer"
              >
                Apply
              </button>
              {dateFrom || dateTo || serviceLine !== "all" ? (
                <Link
                  href="/analytics"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong px-3 text-xs font-medium text-brand-slate hover:bg-brand-cream-subtle"
                >
                  Reset
                </Link>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Projects
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-slate/10 text-brand-slate">
                <FolderKanban className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-brand-slate">
              {summary.totalProjects}
            </p>
            <p className="mt-1.5 text-xs text-text-muted">
              {summary.activeProjects} active · {summary.completedProjects} completed ·{" "}
              <span className={summary.delayedProjects > 0 ? "font-semibold text-[var(--status-overdue-fg)]" : ""}>
                {summary.delayedProjects} delayed
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Task Completion Rate
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-brand-slate">
              {summary.taskCompletionRate}%
            </p>
            <p className="mt-1.5 text-xs text-text-muted">
              {summary.completedTasks} of {summary.totalTasks} tasks completed ({summary.pendingTasks} open)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Overdue &amp; Review
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p
              className={`mt-3 text-3xl font-bold tabular-nums ${
                summary.overdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate"
              }`}
            >
              {summary.overdueTasks}
            </p>
            <p className="mt-1.5 text-xs text-text-muted">
              {summary.overdueTasks} overdue · {summary.reviewBacklog} awaiting review
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Milestone Progress
              </p>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-orange-soft text-brand-orange">
                <Flag className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-brand-slate">
              {summary.milestoneCompletionRate}%
            </p>
            <p className="mt-1.5 text-xs text-text-muted">
              {summary.completedMilestones} of {summary.totalMilestones} phases completed · Avg project{" "}
              {summary.averageProjectProgress}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Distribution & Trend Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <DistributionBarCard
          title="Project Status Distribution"
          description="Non-archived projects grouped by current lifecycle stage."
          segments={[
            { label: "Ongoing", count: report.projectStatusDistribution.ongoing, barClass: "bg-blue-600" },
            { label: "Pending", count: report.projectStatusDistribution.pending, barClass: "bg-slate-400" },
            { label: "On Hold", count: report.projectStatusDistribution.on_hold, barClass: "bg-amber-500" },
            { label: "Completed", count: report.projectStatusDistribution.completed, barClass: "bg-green-600" },
          ]}
        />

        <DistributionBarCard
          title="Task Stage & Priority"
          description="Breakdown across workflow stages."
          segments={[
            { label: "To Do", count: report.taskStatusDistribution.todo, barClass: "bg-slate-400" },
            { label: "In Progress", count: report.taskStatusDistribution.in_progress, barClass: "bg-blue-600" },
            { label: "Review", count: report.taskStatusDistribution.review, barClass: "bg-amber-500" },
            { label: "Completed", count: report.taskStatusDistribution.completed, barClass: "bg-green-600" },
          ]}
        />

        <CompletionTrendCard buckets={report.completionTrend} />
      </div>

      {/* Priority Distribution + Project Performance */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <DistributionBarCard
            title="Task Priority Breakdown"
            description="Distribution across Low, Medium, High, and Critical priorities."
            segments={[
              { label: "Critical", count: report.taskPriorityDistribution.urgent, barClass: "bg-red-600" },
              { label: "High", count: report.taskPriorityDistribution.high, barClass: "bg-amber-500" },
              { label: "Medium", count: report.taskPriorityDistribution.medium, barClass: "bg-brand-slate" },
              { label: "Low", count: report.taskPriorityDistribution.low, barClass: "bg-slate-400" },
            ]}
          />
        </div>

        <div className="lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>Project Delivery Performance</CardTitle>
              <CardDescription>
                Milestone completion, overdue risk, and overall task progress per project.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {report.projectPerformance.length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={<BarChart3 className="h-5 w-5" />}
                    title="No projects in this reporting window"
                    description="Adjust your date range or service-line filter to inspect delivery performance."
                    className="py-8"
                  />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Milestones</TableHead>
                      <TableHead>Target Date</TableHead>
                      <TableHead>Health</TableHead>
                      <TableHead className="min-w-[140px]">Progress</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.projectPerformance.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <Link
                            href={`/projects/${p.id}`}
                            className="group flex flex-col gap-0.5"
                          >
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                              {p.code}
                            </span>
                            <span className="font-semibold text-brand-slate group-hover:underline">
                              {p.name}
                            </span>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <ProjectStatusBadge status={p.status} />
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-text-secondary">
                          {p.completed_milestones}/{p.total_milestones}
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-text-secondary whitespace-nowrap">
                          {formatShortDate(p.target_end_date)}
                        </TableCell>
                        <TableCell>
                          <Badge tone={p.is_delayed ? "overdue" : "completed"}>
                            {p.is_delayed ? "Delayed" : "On Track"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <ProgressBar value={p.progress_percentage} size="sm" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Team Workload Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Team Workload Distribution</CardTitle>
          <CardDescription>
            Factual assignment counts across authorized projects (no artificial rankings).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {report.teamWorkload.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No task assignments in this window"
                description="Assigned tasks within your authorized projects will appear here."
                className="py-8"
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Team Member</TableHead>
                  <TableHead>Role &amp; Department</TableHead>
                  <TableHead>Open</TableHead>
                  <TableHead>In Review</TableHead>
                  <TableHead>Overdue</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Total Assigned</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.teamWorkload.map((w) => (
                  <TableRow key={w.user_id}>
                    <TableCell>
                      <Link
                        href={`/team/${w.user_id}`}
                        className="font-semibold text-brand-slate hover:underline"
                      >
                        {w.full_name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">
                      {USER_ROLE_LABELS[w.role]} · {DEPARTMENT_LABELS[w.department]}
                    </TableCell>
                    <TableCell className="text-sm font-medium tabular-nums text-brand-slate">
                      {w.open_tasks}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums text-text-secondary">
                      {w.in_review_tasks}
                    </TableCell>
                    <TableCell className="text-sm tabular-nums">
                      <span
                        className={
                          w.overdue_tasks > 0
                            ? "font-semibold text-[var(--status-overdue-fg)]"
                            : "text-text-muted"
                        }
                      >
                        {w.overdue_tasks}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm tabular-nums text-[var(--status-completed-fg)]">
                      {w.completed_tasks}
                    </TableCell>
                    <TableCell className="text-sm font-semibold tabular-nums text-brand-slate">
                      {w.total_assigned}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

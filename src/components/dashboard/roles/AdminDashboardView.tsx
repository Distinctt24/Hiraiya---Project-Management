import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Download,
  FolderKanban,
  Plus,
  Users,
} from "lucide-react";
import { CompletionTrendCard } from "@/components/analytics/CompletionTrendCard";
import { DistributionBarCard } from "@/components/analytics/DistributionBarCard";
import { DashboardHeroHeader } from "@/components/dashboard/DashboardHeroHeader";
import { InternshipTeamsOverviewCard } from "@/components/dashboard/InternshipTeamsOverviewCard";
import { ProjectPortfolioList } from "@/components/dashboard/ProjectPortfolioList";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { RoleKpiGrid } from "@/components/dashboard/RoleKpiGrid";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import type { AdminDashboardData } from "@/lib/queries/dashboard-roles";
import type { ProfileRow } from "@/types/database";
import { DEPARTMENT_LABELS, USER_ROLE_LABELS, type UserDepartment, type UserRole } from "@/types/domain";

interface AdminDashboardViewProps {
  profile: ProfileRow;
  data: AdminDashboardData;
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "Admin";
}

export function AdminDashboardView({ profile, data }: AdminDashboardViewProps) {
  const activeDepts = (Object.keys(data.accounts.departmentCounts) as UserDepartment[]).filter(
    (d) => data.accounts.departmentCounts[d] > 0
  );

  const kpis = [
    {
      label: "Total Projects",
      value: data.metrics.totalProjects,
      subtext:
        data.delayedProjects > 0
          ? `${data.metrics.ongoingProjects} ongoing · ${data.delayedProjects} delayed · ${data.metrics.completedProjects} completed`
          : `${data.metrics.ongoingProjects} ongoing · ${data.metrics.pendingProjects} pending · ${data.metrics.completedProjects} completed`,
      icon: <FolderKanban className="h-4 w-4" />,
      accentClass: "bg-brand-slate/10 text-brand-slate",
      href: "/projects",
    },
    {
      label: "Org Task Completion",
      value: `${data.taskCompletionRate}%`,
      subtext: `${data.metrics.completedTasks} of ${data.metrics.totalTasks} tasks completed`,
      icon: <CheckCircle2 className="h-4 w-4" />,
      accentClass: "bg-brand-orange-soft text-brand-orange",
      href: "/analytics",
    },
    {
      label: "Active Personnel",
      value: data.accounts.activeUsers,
      subtext:
        data.accounts.inactiveUsers > 0
          ? `${activeDepts.length} departments · ${data.accounts.inactiveUsers} inactive`
          : `Across ${activeDepts.length} active department${activeDepts.length === 1 ? "" : "s"}`,
      icon: <Users className="h-4 w-4" />,
      accentClass: "bg-blue-50 text-blue-700",
      href: "/team",
    },
    {
      label: "Review & Overdue",
      value: data.metrics.overdueTasks,
      subtext: `${data.metrics.inReviewTasks} awaiting review · ${data.metrics.dueSoonTasks} due in 7d`,
      icon: <AlertTriangle className="h-4 w-4" />,
      accentClass:
        data.metrics.overdueTasks > 0
          ? "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]"
          : "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]",
      valueClass:
        data.metrics.overdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate",
      href: "/deadlines",
    },
  ];

  const projectStatusSegments = [
    { label: "Ongoing", count: data.projectStatusDistribution.ongoing, barClass: "bg-blue-600" },
    { label: "Pending", count: data.projectStatusDistribution.pending, barClass: "bg-slate-400" },
    { label: "On Hold", count: data.projectStatusDistribution.on_hold, barClass: "bg-amber-500" },
    { label: "Completed", count: data.projectStatusDistribution.completed, barClass: "bg-emerald-600" },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeroHeader
        kicker="Organization Control Center"
        title={`Welcome back, ${getFirstName(profile.full_name)}`}
        subtitle="Organization-wide governance, account oversight, and portfolio delivery health across HIRAIYA."
        actions={[
          {
            label: "Manage Users",
            href: "/team",
            variant: "primary",
            icon: <Users className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Register Project",
            href: "/projects/new",
            variant: "outline",
            icon: <Plus className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Analytics",
            href: "/analytics",
            variant: "outline",
            icon: <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Projects CSV",
            href: "/api/reports/export?type=projects",
            variant: "outline",
            externalDownload: true,
            icon: <Download className="h-3.5 w-3.5 text-brand-orange" aria-hidden="true" />,
          },
        ]}
      />

      <RoleKpiGrid ariaLabel="Organization control center metrics" items={kpis} />

      {/* 5-Team Staffing Overview */}
      <InternshipTeamsOverviewCard
        teams={data.teamOverview}
        title="Internship Programme Teams (5)"
        description="Official team staffing across Kizuna, Kaizen, Hikari, Takumi, and Mirai."
        unassignedCount={data.accounts.unassignedTeamUsers}
        showProjectLoad={true}
      />

      {/* Governance & Portfolio Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Personnel &amp; Department Overview</CardTitle>
              <CardDescription>
                Active accounts grouped by role and department ({data.accounts.totalUsers} total accounts).
              </CardDescription>
            </div>
            <Link
              href="/team"
              className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
            >
              Manage accounts
            </Link>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((roleKey) => (
                <div
                  key={roleKey}
                  className="rounded-lg border border-border-subtle bg-brand-cream-subtle/60 px-3 py-2.5"
                >
                  <p className="text-[11px] font-medium text-text-muted">
                    {USER_ROLE_LABELS[roleKey]}
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-brand-slate">
                    {data.accounts.roleCounts[roleKey]}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-slate">
                  Active Personnel by Department
                </p>
                {data.accounts.inactiveUsers > 0 ? (
                  <Badge tone="neutral">{data.accounts.inactiveUsers} inactive</Badge>
                ) : (
                  <Badge tone="completed">All active</Badge>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(DEPARTMENT_LABELS) as UserDepartment[]).map((dept) => {
                  const count = data.accounts.departmentCounts[dept];
                  const pct =
                    data.accounts.activeUsers > 0
                      ? Math.round((count / data.accounts.activeUsers) * 100)
                      : 0;
                  return (
                    <div key={dept} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-brand-slate">
                          {DEPARTMENT_LABELS[dept]}
                        </span>
                        <span className="tabular-nums text-text-muted">
                          <strong className="font-semibold text-brand-slate">{count}</strong> ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-cream">
                        <div
                          className="h-full rounded-full bg-brand-slate"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-5">
          <DistributionBarCard
            title="Project Status Distribution"
            description="Organization-wide delivery lifecycle across non-archived projects."
            segments={projectStatusSegments}
          />
        </div>
      </div>

      {/* Organization Project Monitoring */}
      <ProjectPortfolioList
        projects={data.projects}
        title="Organization Project Portfolio"
        description="Live delivery status across all active HIRAIYA client and internal engagements."
        viewAllHref="/projects"
        viewAllLabel="All projects"
        emptyTitle="No organization projects registered yet"
        emptyDescription="Use Register Project to create the first HIRAIYA delivery engagement."
      />

      {/* Trend & Audit Trail */}
      <div className="grid gap-6 lg:grid-cols-2">
        <CompletionTrendCard buckets={data.completionTrend} />
        <RecentActivityCard
          items={data.recentActivity}
          title="Recent Organization Activity"
          description="Immutable audit log of project, task, and account operations."
          viewAllHref="/activity"
          viewAllLabel="Full audit log"
        />
      </div>
    </div>
  );
}

import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Columns3,
  Flag,
  FolderKanban,
  Plus,
} from "lucide-react";
import { DashboardHeroHeader } from "@/components/dashboard/DashboardHeroHeader";
import { DeadlineAlertCard } from "@/components/dashboard/DeadlineAlertCard";
import { InternshipTeamsOverviewCard } from "@/components/dashboard/InternshipTeamsOverviewCard";
import { ProjectPortfolioList } from "@/components/dashboard/ProjectPortfolioList";
import { RoleKpiGrid } from "@/components/dashboard/RoleKpiGrid";
import { TeamWorkloadCard } from "@/components/dashboard/TeamWorkloadCard";
import { UpcomingMilestonesCard } from "@/components/dashboard/UpcomingMilestonesCard";
import type { PmDashboardData } from "@/lib/queries/dashboard-roles";
import type { ProfileRow } from "@/types/database";

interface ProjectManagerDashboardViewProps {
  profile: ProfileRow;
  data: PmDashboardData;
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "Manager";
}

export function ProjectManagerDashboardView({
  profile,
  data,
}: ProjectManagerDashboardViewProps) {
  const activeCount = data.metrics.ongoingProjects + data.metrics.pendingProjects;

  const kpis = [
    {
      label: "Active Portfolio",
      value: activeCount,
      subtext:
        data.delayedProjects > 0
          ? `${data.delayedProjects} delayed · ${data.metrics.completedProjects} completed`
          : `${data.metrics.ongoingProjects} ongoing · ${data.metrics.pendingProjects} pending`,
      icon: <FolderKanban className="h-4 w-4" />,
      accentClass: "bg-brand-slate/10 text-brand-slate",
      href: "/projects",
    },
    {
      label: "Milestone Completion",
      value: `${data.milestoneCompletionRate}%`,
      subtext: `${data.completedMilestones} of ${data.totalMilestones} milestones completed`,
      icon: <Flag className="h-4 w-4" />,
      accentClass: "bg-blue-50 text-blue-700",
      href: "/projects",
    },
    {
      label: "Overdue & At-Risk",
      value: data.metrics.overdueTasks,
      subtext: `${data.metrics.dueSoonTasks} due within 7 days · ${data.metrics.inReviewTasks} in review`,
      icon: <AlertTriangle className="h-4 w-4" />,
      accentClass:
        data.metrics.overdueTasks > 0
          ? "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]"
          : "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]",
      valueClass:
        data.metrics.overdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate",
      href: "/deadlines",
    },
    {
      label: "Avg. Delivery Progress",
      value: `${data.metrics.averageProgress}%`,
      subtext: `Across ${data.metrics.totalProjects} tracked project${data.metrics.totalProjects === 1 ? "" : "s"}`,
      icon: <CheckCircle2 className="h-4 w-4" />,
      accentClass: "bg-brand-orange-soft text-brand-orange",
      href: "/analytics",
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeroHeader
        kicker="Project Operations"
        title={`Welcome back, ${getFirstName(profile.full_name)}`}
        subtitle="Manage HIRAIYA's delivery portfolio, milestones, schedules, and cross-team workload."
        actions={[
          {
            label: "Register Project",
            href: "/projects/new",
            variant: "primary",
            icon: <Plus className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Deadlines",
            href: "/deadlines",
            variant: "outline",
            icon: <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Task Board",
            href: "/tasks?view=board",
            variant: "outline",
            icon: <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Reports",
            href: "/analytics",
            variant: "outline",
            icon: <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
        ]}
      />

      <RoleKpiGrid ariaLabel="Project operations metrics" items={kpis} />

      {/* Team Delivery & Workload Overview */}
      <InternshipTeamsOverviewCard
        teams={data.teamOverview}
        title="Internship Teams Delivery & Workload"
        description="Assigned project counts, active task distribution, and team leads across all five teams."
        showProjectLoad={true}
      />

      {/* Active Portfolio + Upcoming Milestones */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <ProjectPortfolioList
            projects={data.projects}
            title="Active Project Portfolio"
            description="Track target dates, overdue task pressure, and automated completion progress."
            viewAllHref="/projects"
            viewAllLabel="Manage portfolio"
            emptyTitle="No active projects registered"
            emptyDescription="Register a new project to begin milestone planning and team task assignment."
          />
        </div>
        <div className="lg:col-span-4">
          <UpcomingMilestonesCard items={data.upcomingMilestones} />
        </div>
      </div>

      {/* Team Workload + Deadlines */}
      <div className="grid gap-6 lg:grid-cols-2">
        <TeamWorkloadCard
          members={data.teamWorkload}
          title="Cross-Team Workload Snapshot"
          description="Active team members ordered by open and overdue task volume."
          viewAllHref="/analytics"
          viewAllLabel="Full workload report"
        />
        <DeadlineAlertCard
          items={data.deadlineAlerts}
          title="Portfolio Deadline Attention"
          description="Overdue deliverables and upcoming 7-day deadlines across all projects."
          viewAllHref="/deadlines"
          viewAllLabel="All deadlines"
        />
      </div>
    </div>
  );
}

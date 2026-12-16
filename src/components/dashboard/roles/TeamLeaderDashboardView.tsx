import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Columns3,
  FolderKanban,
} from "lucide-react";
import { DistributionBarCard } from "@/components/analytics/DistributionBarCard";
import { DashboardHeroHeader } from "@/components/dashboard/DashboardHeroHeader";
import { DeadlineAlertCard } from "@/components/dashboard/DeadlineAlertCard";
import { MyInternshipTeamCard } from "@/components/dashboard/MyInternshipTeamCard";
import { ProjectPortfolioList } from "@/components/dashboard/ProjectPortfolioList";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { ReviewQueueCard } from "@/components/dashboard/ReviewQueueCard";
import { RoleKpiGrid } from "@/components/dashboard/RoleKpiGrid";
import { TeamWorkloadCard } from "@/components/dashboard/TeamWorkloadCard";
import type { TeamLeaderDashboardData } from "@/lib/queries/dashboard-roles";
import type { ProfileRow } from "@/types/database";

interface TeamLeaderDashboardViewProps {
  profile: ProfileRow;
  data: TeamLeaderDashboardData;
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "Leader";
}

export function TeamLeaderDashboardView({
  profile,
  data,
}: TeamLeaderDashboardViewProps) {
  const kpis = [
    {
      label: "Assigned Projects",
      value: data.metrics.totalProjects,
      subtext: `${data.metrics.ongoingProjects} ongoing · ${data.metrics.completedProjects} completed`,
      icon: <FolderKanban className="h-4 w-4" />,
      accentClass: "bg-brand-slate/10 text-brand-slate",
      href: "/projects",
    },
    {
      label: "Awaiting My Review",
      value: data.metrics.inReviewTasks,
      subtext:
        data.metrics.inReviewTasks > 0
          ? "Ready for approval or revision"
          : "No tasks currently in review",
      icon: <ClipboardCheck className="h-4 w-4" />,
      accentClass:
        data.metrics.inReviewTasks > 0
          ? "bg-brand-orange-soft text-brand-orange"
          : "bg-blue-50 text-blue-700",
      valueClass: data.metrics.inReviewTasks > 0 ? "text-brand-orange" : "text-brand-slate",
      href: "/tasks?status=review",
    },
    {
      label: "Team Overdue Tasks",
      value: data.metrics.overdueTasks,
      subtext:
        data.metrics.dueSoonTasks > 0
          ? `${data.metrics.dueSoonTasks} due within 7 days`
          : "No urgent 7-day deadlines",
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
      label: "Team Completion Rate",
      value: `${data.taskCompletionRate}%`,
      subtext: `${data.metrics.completedTasks} of ${data.metrics.totalTasks} tasks completed`,
      icon: <CheckCircle2 className="h-4 w-4" />,
      accentClass: "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]",
      href: "/analytics",
    },
  ];

  const taskStageSegments = [
    { label: "To Do", count: data.taskStatusDistribution.todo, barClass: "bg-slate-400" },
    { label: "In Progress", count: data.taskStatusDistribution.in_progress, barClass: "bg-blue-600" },
    { label: "Review", count: data.taskStatusDistribution.review, barClass: "bg-amber-500" },
    { label: "Completed", count: data.taskStatusDistribution.completed, barClass: "bg-emerald-600" },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeroHeader
        kicker="Team Execution"
        title={`Welcome back, ${getFirstName(profile.full_name)}`}
        subtitle="Coordinate your assigned projects, approve deliverables in review, and monitor team execution."
        actions={[
          {
            label: "Review Queue",
            href: "/tasks?status=review",
            variant: "primary",
            icon: <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Task Board",
            href: "/tasks?view=board",
            variant: "outline",
            icon: <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Team Deadlines",
            href: "/deadlines",
            variant: "outline",
            icon: <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Team Analytics",
            href: "/analytics",
            variant: "outline",
            icon: <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
        ]}
      />

      <RoleKpiGrid ariaLabel="Team execution metrics" items={kpis} />

      {/* Review Queue + Task Stage Distribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ReviewQueueCard items={data.reviewQueue} />
        </div>
        <div className="lg:col-span-5">
          <DistributionBarCard
            title="Assigned Project Task Stages"
            description="Workflow distribution across tasks in your assigned projects."
            segments={taskStageSegments}
          />
        </div>
      </div>

      {/* Assigned Projects + Assigned Team Workload */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ProjectPortfolioList
            projects={data.projects}
            title="My Assigned Projects"
            description="Delivery progress and task completion for projects you lead or participate in."
            viewAllHref="/projects"
            viewAllLabel="All assigned"
            emptyTitle="No projects assigned to you yet"
            emptyDescription="Once a Project Manager assigns you to a project, it will appear here for team execution."
          />
        </div>
        <div className="space-y-6 lg:col-span-5">
          <MyInternshipTeamCard teamInfo={data.myTeamInfo} roleLabel="leader" />
          <TeamWorkloadCard
            members={data.teamWorkload}
            title="Assigned Team Workload"
            description="Workload across members assigned to your active projects."
            viewAllHref="/analytics"
            viewAllLabel="Assigned analytics"
          />
        </div>
      </div>

      {/* Deadlines & Team Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DeadlineAlertCard
          items={data.deadlineAlerts}
          title="Upcoming Team Deadlines"
          description="Overdue and 7-day deliverables across your assigned projects."
          viewAllHref="/deadlines"
          viewAllLabel="All deadlines"
        />
        <RecentActivityCard
          items={data.recentActivity}
          title="Assigned Project Activity"
          description="Recent task updates, reviews, and milestone activity for your team."
          viewAllHref="/activity"
          viewAllLabel="Project activity"
        />
      </div>
    </div>
  );
}

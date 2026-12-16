import Link from "next/link";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Columns3,
  FolderKanban,
} from "lucide-react";
import { DashboardHeroHeader } from "@/components/dashboard/DashboardHeroHeader";
import { DeadlineAlertCard } from "@/components/dashboard/DeadlineAlertCard";
import { MyInternshipTeamCard } from "@/components/dashboard/MyInternshipTeamCard";
import { MyPriorityTasksCard } from "@/components/dashboard/MyPriorityTasksCard";
import { PersonalNotificationsCard } from "@/components/dashboard/PersonalNotificationsCard";
import { RoleKpiGrid } from "@/components/dashboard/RoleKpiGrid";
import { ProjectStatusBadge } from "@/components/projects/StatusBadges";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { MemberDashboardData } from "@/lib/queries/dashboard-roles";
import { formatShortDate } from "@/lib/utils/dates";
import type { ProfileRow } from "@/types/database";

interface MemberDashboardViewProps {
  profile: ProfileRow;
  data: MemberDashboardData;
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "there";
}

export function MemberDashboardView({ profile, data }: MemberDashboardViewProps) {
  const kpis = [
    {
      label: "My Open Tasks",
      value: data.myOpenTasks,
      subtext: `${data.myInProgressTasks} in progress · ${data.myTotalTasks} total assigned`,
      icon: <CheckSquare className="h-4 w-4" />,
      accentClass: "bg-brand-slate/10 text-brand-slate",
      href: "/tasks?assignee=mine",
    },
    {
      label: "Overdue & Due Soon",
      value: data.myOverdueTasks,
      subtext:
        data.myDueSoonTasks > 0
          ? `${data.myDueSoonTasks} due within 7 days`
          : "No urgent deadlines in the next 7 days",
      icon: <AlertTriangle className="h-4 w-4" />,
      accentClass:
        data.myOverdueTasks > 0
          ? "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]"
          : "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)]",
      valueClass:
        data.myOverdueTasks > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate",
      href: "/deadlines?scope=mine",
    },
    {
      label: "Submitted for Review",
      value: data.myInReviewTasks,
      subtext:
        data.myInReviewTasks > 0
          ? "Awaiting Team Lead or PM approval"
          : "No tasks currently awaiting review",
      icon: <Clock className="h-4 w-4" />,
      accentClass: "bg-amber-50 text-amber-700",
      href: "/tasks?assignee=mine&status=review",
    },
    {
      label: "My Completed Tasks",
      value: data.myCompletedTasks,
      subtext:
        data.myTotalTasks > 0
          ? `${data.myCompletionRate}% personal completion rate`
          : "No completed tasks recorded yet",
      icon: <CheckCircle2 className="h-4 w-4" />,
      accentClass: "bg-brand-orange-soft text-brand-orange",
      href: "/tasks?assignee=mine&status=completed",
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeroHeader
        kicker="Personal Workspace"
        title={`Welcome back, ${getFirstName(profile.full_name)}`}
        subtitle="Your assigned tasks, upcoming deadlines, and project updates."
        actions={[
          {
            label: "My Tasks",
            href: "/tasks?assignee=mine",
            variant: "primary",
            icon: <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "My Board",
            href: "/tasks?assignee=mine&view=board",
            variant: "outline",
            icon: <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "My Deadlines",
            href: "/deadlines?scope=mine",
            variant: "outline",
            icon: <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            label: "Notifications",
            href: "/notifications",
            variant: "outline",
            icon: <Bell className="h-3.5 w-3.5" aria-hidden="true" />,
          },
        ]}
      />

      <RoleKpiGrid ariaLabel="Personal task metrics" items={kpis} />

      {/* Priority Tasks + Personal Deadlines */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <MyPriorityTasksCard items={data.priorityTasks} />
        </div>
        <div className="lg:col-span-4">
          <DeadlineAlertCard
            items={data.myDeadlineAlerts}
            title="My Upcoming Deadlines"
            description="Your overdue tasks and deliverables due within 7 days."
            viewAllHref="/deadlines?scope=mine"
            viewAllLabel="My deadlines"
            emptyTitle="No upcoming personal deadlines"
            emptyDescription="Your assigned tasks have no overdue or 7-day urgent deadlines."
            showAssignee={false}
          />
        </div>
      </div>

      {/* Compact Assigned Projects + Personal Notifications */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>My Assigned Projects</CardTitle>
              <CardDescription>
                Projects you are part of with your personal task count and overall progress.
              </CardDescription>
            </div>
            <Link
              href="/projects"
              className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
            >
              View projects
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {data.assignedProjects.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" />}
                title="No assigned projects yet"
                description="Projects you are added to will appear here along with your assigned tasks."
                className="py-8"
              />
            ) : (
              <ul className="divide-y divide-border-subtle/70">
                {data.assignedProjects.map((project) => (
                  <li key={project.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/projects/${project.id}`}
                          className="group flex flex-col gap-0.5"
                        >
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                            {project.code}
                          </span>
                          <span className="truncate text-sm font-semibold text-brand-slate group-hover:underline">
                            {project.name}
                          </span>
                        </Link>
                      </div>
                      <ProjectStatusBadge status={project.status} />
                    </div>
                    <ProgressBar value={project.progress_percentage} size="sm" />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                      <span>
                        My tasks: <strong className="text-brand-slate">{project.my_open_tasks}</strong>{" "}
                        open · <strong className="text-brand-slate">{project.my_completed_tasks}</strong>{" "}
                        done
                        {project.my_overdue_tasks > 0 ? (
                          <span className="ml-1.5 font-semibold text-[var(--status-overdue-fg)]">
                            ({project.my_overdue_tasks} overdue)
                          </span>
                        ) : null}
                      </span>
                      <span className="tabular-nums">
                        Target {formatShortDate(project.target_end_date)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <MyInternshipTeamCard teamInfo={data.myTeamInfo} roleLabel="member" />
          <PersonalNotificationsCard notifications={data.notifications} />
        </div>
      </div>
    </div>
  );
}

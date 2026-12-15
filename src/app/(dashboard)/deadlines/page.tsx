import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarCheck, CalendarClock, Clock } from "lucide-react";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canManageTasks } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getDeadlinesData, type EnrichedTask } from "@/lib/queries/tasks";
import { formatShortDate } from "@/lib/utils/dates";
import type { ProfileRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Deadlines",
};

interface DeadlinesPageProps {
  searchParams: Promise<{
    project?: string;
    scope?: string;
  }>;
}

function DeadlineTableSection({
  title,
  description,
  badgeTone,
  badgeLabel,
  tasks,
  profile,
  memberSet,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  description: string;
  badgeTone: "overdue" | "review" | "neutral";
  badgeLabel: string;
  tasks: EnrichedTask[];
  profile: ProfileRow;
  memberSet: Set<string>;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge tone={badgeTone}>
          {tasks.length} {badgeLabel}
        </Badge>
      </CardHeader>
      <CardContent className="p-0">
        {tasks.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarCheck className="h-5 w-5" />}
              title={emptyTitle}
              description={emptyDescription}
              className="py-8"
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Stage</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.map((task) => {
                const isMember = memberSet.has(task.project_id);
                const canApprove = canManageTasks(profile, isMember);
                const canUpdate = canApprove || (isMember && task.assignee_id === profile.id);

                return (
                  <TableRow key={task.id}>
                    <TableCell>
                      <Link
                        href={`/tasks/${task.id}`}
                        className="font-semibold text-brand-slate hover:underline"
                      >
                        {task.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link
                        href={`/projects/${task.project_id}`}
                        className="text-xs font-semibold uppercase tracking-wider text-brand-orange hover:underline"
                      >
                        {task.project_code}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">
                      {task.assignee_name ?? "Unassigned"}
                    </TableCell>
                    <TableCell>
                      <TaskPriorityBadge priority={task.priority} />
                    </TableCell>
                    <TableCell className="text-xs tabular-nums whitespace-nowrap">
                      <span
                        className={
                          task.is_overdue
                            ? "font-semibold text-[var(--status-overdue-fg)]"
                            : task.is_due_soon
                              ? "font-medium text-[var(--status-review-fg)]"
                              : "text-text-secondary"
                        }
                      >
                        {formatShortDate(task.due_date)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <TaskStatusSelect
                        taskId={task.id}
                        currentStatus={task.status}
                        canUpdateStatus={canUpdate}
                        canApproveCompletion={canApprove}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default async function DeadlinesPage({ searchParams }: DeadlinesPageProps) {
  const params = await searchParams;
  const profile = await requireAuthenticatedProfile();
  const projectFilter = params.project ?? "all";
  const scopeFilter = params.scope === "mine" ? "mine" : "all";

  const { overdue, dueSoon, upcoming, projects, memberProjectIds } = await getDeadlinesData({
    projectId: projectFilter,
    scope: scopeFilter,
    currentUserId: profile.id,
  });

  const memberSet = new Set(memberProjectIds);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Schedule Monitoring
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Deadlines
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Monitor overdue items first and track upcoming deliverable schedules across projects.
          </p>
        </div>

        <form method="GET" className="flex flex-wrap items-center gap-2">
          <select
            name="project"
            aria-label="Filter by project"
            defaultValue={projectFilter}
            className="h-9 rounded-lg border border-border-strong bg-surface-card px-3 text-xs font-medium text-brand-slate"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>

          <select
            name="scope"
            aria-label="Filter by assignment"
            defaultValue={scopeFilter}
            className="h-9 rounded-lg border border-border-strong bg-surface-card px-3 text-xs font-medium text-brand-slate"
          >
            <option value="all">All Team</option>
            <option value="mine">Assigned to Me</option>
          </select>

          <button
            type="submit"
            className="inline-flex h-9 items-center justify-center rounded-lg bg-brand-slate px-3.5 text-xs font-medium text-white hover:bg-brand-slate-dark cursor-pointer"
          >
            Filter
          </button>
        </form>
      </div>

      {/* Deadline Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Overdue
              </p>
              <p
                className={`mt-2 text-3xl font-bold tabular-nums ${
                  overdue.length > 0 ? "text-[var(--status-overdue-fg)]" : "text-brand-slate"
                }`}
              >
                {overdue.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Due Within 7 Days
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-brand-slate">
                {dueSoon.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--status-review-bg)] text-[var(--status-review-fg)]">
              <CalendarClock className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                Upcoming (&gt; 7 Days)
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-brand-slate">
                {upcoming.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-slate/10 text-brand-slate">
              <Clock className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Section */}
      <DeadlineTableSection
        title="Overdue Tasks"
        description="Open deliverables past their target deadline requiring immediate attention."
        badgeTone="overdue"
        badgeLabel="overdue"
        tasks={overdue}
        profile={profile}
        memberSet={memberSet}
        emptyTitle="No overdue tasks"
        emptyDescription="Every open deliverable is currently within its target deadline."
      />

      {/* Due Soon Section */}
      <DeadlineTableSection
        title="Due Within 7 Days"
        description="Deliverables approaching deadline this week."
        badgeTone="review"
        badgeLabel="due soon"
        tasks={dueSoon}
        profile={profile}
        memberSet={memberSet}
        emptyTitle="No tasks due within 7 days"
        emptyDescription="Upcoming deadlines for the next week are clear."
      />

      {/* Upcoming Section */}
      <DeadlineTableSection
        title="Upcoming Schedule"
        description="Open deliverables scheduled more than 7 days ahead."
        badgeTone="neutral"
        badgeLabel="scheduled"
        tasks={upcoming}
        profile={profile}
        memberSet={memberSet}
        emptyTitle="No future scheduled tasks"
        emptyDescription="Assign due dates to tasks to monitor them on the upcoming schedule."
      />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { CheckSquare, Columns3, List, Search } from "lucide-react";
import { TaskPriorityBadge } from "@/components/tasks/TaskBadges";
import { TaskBoard } from "@/components/tasks/TaskBoard";
import { TaskStatusSelect } from "@/components/tasks/TaskStatusSelect";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canManageTasks } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getTasksList } from "@/lib/queries/tasks";
import { formatShortDate } from "@/lib/utils/dates";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/types/domain";

export const metadata: Metadata = {
  title: "Tasks",
};

interface TasksPageProps {
  searchParams: Promise<{
    project?: string;
    status?: string;
    priority?: string;
    assignee?: string;
    q?: string;
    view?: string;
  }>;
}

export default async function TasksPage({ searchParams }: TasksPageProps) {
  const params = await searchParams;
  const profile = await requireAuthenticatedProfile();

  const projectFilter = params.project ?? "all";
  const statusFilter = (params.status as TaskStatus | "all" | undefined) ?? "all";
  const priorityFilter = (params.priority as TaskPriority | "all" | undefined) ?? "all";
  const assigneeFilter = (params.assignee as "all" | "mine" | "unassigned" | undefined) ?? "all";
  const queryFilter = params.q ?? "";
  const viewMode = params.view === "board" ? "board" : "list";

  const { tasks, projects, memberProjectIds } = await getTasksList({
    projectId: projectFilter,
    status: statusFilter,
    priority: priorityFilter,
    assignee: assigneeFilter,
    query: queryFilter,
    currentUserId: profile.id,
  });

  const memberSet = new Set(memberProjectIds);

  function buildViewHref(targetView: "list" | "board") {
    const sp = new URLSearchParams();
    if (projectFilter !== "all") sp.set("project", projectFilter);
    if (statusFilter !== "all") sp.set("status", statusFilter);
    if (priorityFilter !== "all") sp.set("priority", priorityFilter);
    if (assigneeFilter !== "all") sp.set("assignee", assigneeFilter);
    if (queryFilter) sp.set("q", queryFilter);
    sp.set("view", targetView);
    return `/tasks?${sp.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Delivery Execution
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Track assigned deliverables across To Do, In Progress, Review, and Completed stages.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border-strong bg-surface-card p-1">
          <Link
            href={buildViewHref("list")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "list"
                ? "bg-brand-slate text-white"
                : "text-brand-slate hover:bg-brand-cream-subtle"
            }`}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>List</span>
          </Link>
          <Link
            href={buildViewHref("board")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              viewMode === "board"
                ? "bg-brand-slate text-white"
                : "text-brand-slate hover:bg-brand-cream-subtle"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Board</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <input type="hidden" name="view" value={viewMode} />

            <div className="sm:col-span-3">
              <label
                htmlFor="q"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={queryFilter}
                  placeholder="Title, code, assignee..."
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted/70 focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="project"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Project
              </label>
              <select
                id="project"
                name="project"
                defaultValue={projectFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="status"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Stage
              </label>
              <select
                id="status"
                name="status"
                defaultValue={statusFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Stages</option>
                {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {TASK_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="priority"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Priority
              </label>
              <select
                id="priority"
                name="priority"
                defaultValue={priorityFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Priorities</option>
                {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="assignee"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Ownership
              </label>
              <select
                id="assignee"
                name="assignee"
                defaultValue={assigneeFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Team</option>
                <option value="mine">Assigned to Me</option>
                <option value="unassigned">Unassigned</option>
              </select>
            </div>

            <div className="sm:col-span-1">
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-slate px-3 text-sm font-medium text-white transition-colors hover:bg-brand-slate-dark cursor-pointer"
              >
                Apply
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Content */}
      {tasks.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <EmptyState
              icon={<CheckSquare className="h-5 w-5" />}
              title="No matching tasks found"
              description="Adjust your filters or open a project to create and assign new deliverables."
            />
          </CardContent>
        </Card>
      ) : viewMode === "board" ? (
        <TaskBoard tasks={tasks} profile={profile} memberProjectIds={memberSet} />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Deadline</TableHead>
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
                        {task.milestone_title ? (
                          <p className="mt-0.5 text-xs text-text-muted">{task.milestone_title}</p>
                        ) : null}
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
                          {task.is_overdue ? "Overdue · " : ""}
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
          </CardContent>
        </Card>
      )}
    </div>
  );
}

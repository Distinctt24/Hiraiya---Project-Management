import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getGlobalActivityLog } from "@/lib/queries/collaboration";
import { formatDateTime } from "@/lib/utils/dates";

export const metadata: Metadata = {
  title: "Activity Log",
};

interface ActivityPageProps {
  searchParams: Promise<{
    project?: string;
    actor?: string;
    entityType?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}

function summarizeMetadata(entityType: string, action: string, meta: Record<string, unknown>): string {
  const label =
    typeof meta.title === "string"
      ? meta.title
      : typeof meta.name === "string"
        ? meta.name
        : entityType;

  if (action === "status_changed" && typeof meta.to === "string") {
    return `Changed "${label}" status to ${meta.to.replace("_", " ")}`;
  }
  return `${action.replaceAll("_", " ")} ${entityType} "${label}"`;
}

export default async function ActivityPage({ searchParams }: ActivityPageProps) {
  await requireAuthenticatedProfile();
  const params = await searchParams;

  const projectFilter = params.project ?? "all";
  const actorFilter = params.actor ?? "all";
  const entityFilter = params.entityType ?? "all";
  const dateFrom = params.from ?? "";
  const dateTo = params.to ?? "";
  const pageNum = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const data = await getGlobalActivityLog({
    projectId: projectFilter,
    actorId: actorFilter,
    entityType: entityFilter,
    dateFrom,
    dateTo,
    page: pageNum,
    pageSize: 20,
  });

  function buildPageHref(targetPage: number) {
    const sp = new URLSearchParams();
    if (projectFilter !== "all") sp.set("project", projectFilter);
    if (actorFilter !== "all") sp.set("actor", actorFilter);
    if (entityFilter !== "all") sp.set("entityType", entityFilter);
    if (dateFrom) sp.set("from", dateFrom);
    if (dateTo) sp.set("to", dateTo);
    sp.set("page", String(targetPage));
    return `/activity?${sp.toString()}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
          Audit Trail
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
          Activity Log
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Immutable chronological record of project, milestone, task, and account actions within
          your authorized scope.
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-3">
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
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary"
              >
                <option value="all">All Projects</option>
                {data.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="actor"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                User
              </label>
              <select
                id="actor"
                name="actor"
                defaultValue={actorFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary"
              >
                <option value="all">All Users</option>
                {data.actors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="entityType"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Type
              </label>
              <select
                id="entityType"
                name="entityType"
                defaultValue={entityFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary"
              >
                <option value="all">All Types</option>
                <option value="project">Project</option>
                <option value="milestone">Milestone</option>
                <option value="task">Task</option>
                <option value="member">Member</option>
                <option value="user">User Account</option>
              </select>
            </div>

            <div className="sm:col-span-2">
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
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary"
              />
            </div>

            <div className="sm:col-span-2">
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
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-2.5 text-sm text-text-primary"
              />
            </div>

            <div className="sm:col-span-1">
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-slate px-3 text-sm font-medium text-white hover:bg-brand-slate-dark cursor-pointer"
              >
                Filter
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Activity Table */}
      <Card>
        <CardContent className="p-0">
          {data.entries.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Activity className="h-5 w-5" />}
                title="No activity records match your filters"
                description="Adjust your date range, project, or user filters to inspect audit history."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead>Event</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.entries.map((entry) => {
                  const meta =
                    entry.metadata &&
                    typeof entry.metadata === "object" &&
                    !Array.isArray(entry.metadata)
                      ? (entry.metadata as Record<string, unknown>)
                      : {};
                  return (
                    <TableRow key={entry.id}>
                      <TableCell className="text-xs tabular-nums text-text-muted whitespace-nowrap">
                        {formatDateTime(entry.created_at)}
                      </TableCell>
                      <TableCell className="text-sm font-medium text-brand-slate whitespace-nowrap">
                        {entry.actor_name}
                      </TableCell>
                      <TableCell>
                        <Badge tone="neutral">{entry.entity_type}</Badge>
                      </TableCell>
                      <TableCell>
                        {entry.project_id && entry.project_code ? (
                          <Link
                            href={`/projects/${entry.project_id}`}
                            className="text-xs font-semibold uppercase tracking-wider text-brand-orange hover:underline"
                          >
                            {entry.project_code}
                          </Link>
                        ) : (
                          <span className="text-xs text-text-muted">System</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-text-secondary">
                        {summarizeMetadata(entry.entity_type, entry.action, meta)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-text-muted">
        <span className="tabular-nums">
          Page {data.page} of {data.totalPages} ({data.totalCount} total events)
        </span>
        <div className="flex items-center gap-2">
          {data.page > 1 ? (
            <Link
              href={buildPageHref(data.page - 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface-card px-3 font-medium text-brand-slate hover:bg-brand-cream-subtle"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </Link>
          ) : null}
          {data.page < data.totalPages ? (
            <Link
              href={buildPageHref(data.page + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface-card px-3 font-medium text-brand-slate hover:bg-brand-cream-subtle"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

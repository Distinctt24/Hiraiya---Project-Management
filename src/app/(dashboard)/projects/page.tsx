import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Pencil, Plus, Search } from "lucide-react";
import { DeleteProjectButton } from "@/components/projects/DeleteProjectButton";
import { ProjectStatusBadge } from "@/components/projects/StatusBadges";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canManageProjects } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getProjectsList } from "@/lib/queries/projects";
import { formatShortDate } from "@/lib/utils/dates";
import {
  PROJECT_STATUS_LABELS,
  SERVICE_LINE_LABELS,
  type ProjectStatus,
  type ServiceLine,
} from "@/types/domain";

export const metadata: Metadata = {
  title: "Projects",
};

interface ProjectsPageProps {
  searchParams: Promise<{
    status?: string;
    serviceLine?: string;
    q?: string;
  }>;
}

export default async function ProjectsPage({ searchParams }: ProjectsPageProps) {
  const params = await searchParams;
  const statusFilter = (params.status as ProjectStatus | "all" | undefined) ?? "all";
  const serviceLineFilter = (params.serviceLine as ServiceLine | "all" | undefined) ?? "all";
  const queryFilter = params.q ?? "";

  const [profile, projects] = await Promise.all([
    requireAuthenticatedProfile(),
    getProjectsList({
      status: statusFilter,
      serviceLine: serviceLineFilter,
      query: queryFilter,
    }),
  ]);

  const canCreate = canManageProjects(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            {canCreate ? "Portfolio Directory" : "Assigned Projects"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            {canCreate ? "Projects" : "My Projects"}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {canCreate
              ? "Register projects, monitor delivery schedules, and manage phases across service lines."
              : "Projects assigned to you with real-time delivery schedules and progress."}
          </p>
        </div>

        {canCreate ? (
          <Link
            href="/projects/new"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-orange px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-orange-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Register Project</span>
          </Link>
        ) : null}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5">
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
                  placeholder="Search by code, name, or description..."
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted/70 focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
                />
              </div>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="status"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Status
              </label>
              <select
                id="status"
                name="status"
                defaultValue={statusFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Active</option>
                {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {PROJECT_STATUS_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="serviceLine"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Service Line
              </label>
              <select
                id="serviceLine"
                name="serviceLine"
                defaultValue={serviceLineFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Service Lines</option>
                {(Object.keys(SERVICE_LINE_LABELS) as ServiceLine[]).map((key) => (
                  <option key={key} value={key}>
                    {SERVICE_LINE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-slate px-3 text-sm font-medium text-white transition-colors hover:bg-brand-slate-dark cursor-pointer"
              >
                Filter
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardContent className="p-0">
          {projects.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" />}
                title="No matching projects found"
                description="Try adjusting your filters or register a new project to begin tracking milestones and deliverables."
                action={
                  canCreate ? (
                    <Link
                      href="/projects/new"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-brand-orange px-3.5 text-xs font-medium text-white hover:bg-brand-orange-hover"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Register Project</span>
                    </Link>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Service Line</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead>Milestones</TableHead>
                  <TableHead>Target Date</TableHead>
                  <TableHead className="min-w-[160px]">Progress</TableHead>
                  {canCreate ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link
                        href={`/projects/${project.id}`}
                        className="group flex flex-col gap-0.5 focus-visible:outline-none"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                          {project.code}
                        </span>
                        <span className="font-semibold text-brand-slate group-hover:underline">
                          {project.name}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">
                      {SERVICE_LINE_LABELS[project.service_line]}
                    </TableCell>
                    <TableCell>
                      <ProjectStatusBadge status={project.status} />
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-text-secondary">
                      {project.member_count} member{project.member_count === 1 ? "" : "s"}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-text-secondary">
                      {project.milestone_count} phase{project.milestone_count === 1 ? "" : "s"}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-text-secondary whitespace-nowrap">
                      {formatShortDate(project.target_end_date)}
                    </TableCell>
                    <TableCell>
                      <ProgressBar value={project.progress_percentage} size="sm" />
                    </TableCell>
                    {canCreate ? (
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/projects/${project.id}/settings`}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-border-strong bg-surface-card px-2.5 text-xs font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Link>
                          {project.status !== "archived" ? (
                            <DeleteProjectButton
                              projectId={project.id}
                              projectCode={project.code}
                              projectName={project.name}
                              variant="icon"
                            />
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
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

import Link from "next/link";
import { FolderKanban } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import type { DashboardProjectItem } from "@/lib/queries/dashboard";
import { formatShortDate } from "@/lib/utils/dates";
import {
  PROJECT_STATUS_LABELS,
  SERVICE_LINE_LABELS,
  type ProjectStatus,
} from "@/types/domain";

const PROJECT_STATUS_TONE: Record<ProjectStatus, BadgeTone> = {
  pending: "todo",
  ongoing: "progress",
  on_hold: "review",
  completed: "completed",
  archived: "neutral",
};

interface ProjectPortfolioListProps {
  projects: DashboardProjectItem[];
}

export function ProjectPortfolioList({ projects }: ProjectPortfolioListProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Project Portfolio</CardTitle>
          <CardDescription>
            Live completion progress calculated automatically from task status updates.
          </CardDescription>
        </div>
        <Badge tone="neutral">{projects.length} total</Badge>
      </CardHeader>

      <CardContent className="p-0">
        {projects.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" />}
              title="No projects in your workspace yet"
              description="Projects assigned to you or registered by Project Management will appear here with real-time delivery progress."
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Service Line</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Target Date</TableHead>
                <TableHead>Tasks</TableHead>
                <TableHead className="min-w-[160px]">Progress</TableHead>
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
                      <span className="font-medium text-brand-slate group-hover:underline">
                        {project.name}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-text-secondary">
                    {SERVICE_LINE_LABELS[project.service_line]}
                  </TableCell>
                  <TableCell>
                    <Badge tone={PROJECT_STATUS_TONE[project.status]}>
                      {PROJECT_STATUS_LABELS[project.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs tabular-nums text-text-secondary whitespace-nowrap">
                    {formatShortDate(project.target_end_date)}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums whitespace-nowrap">
                    <span className="font-medium text-brand-slate">
                      {project.completed_tasks}/{project.total_tasks}
                    </span>
                    {project.overdue_tasks > 0 ? (
                      <span className="ml-2 font-medium text-[var(--status-overdue-fg)]">
                        ({project.overdue_tasks} overdue)
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <ProgressBar value={project.progress_percentage} size="sm" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

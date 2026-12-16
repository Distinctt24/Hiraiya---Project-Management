import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Pencil } from "lucide-react";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { DeleteProjectButton } from "@/components/projects/DeleteProjectButton";
import { MilestoneManager } from "@/components/projects/MilestoneManager";
import { ProjectTeamPanel } from "@/components/projects/ProjectTeamPanel";
import { ProjectStatusBadge } from "@/components/projects/StatusBadges";
import { ProjectTasksSection } from "@/components/tasks/ProjectTasksSection";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  canManageMilestones,
  canManageProjects,
  canManageProjectTeam,
  canManageTasks,
} from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getProjectDetail } from "@/lib/queries/projects";
import { formatShortDate } from "@/lib/utils/dates";
import { SERVICE_LINE_LABELS, TEAM_LABELS } from "@/types/domain";

export const metadata: Metadata = {
  title: "Project Detail",
};

interface ProjectDetailPageProps {
  params: Promise<{ projectId: string }>;
}

export default async function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const { projectId } = await params;
  const profile = await requireAuthenticatedProfile();
  const detail = await getProjectDetail(projectId, profile.id);

  if (!detail) {
    notFound();
  }

  const { project, members, availableProfiles, milestones, tasks, activity, isCurrentUserMember } =
    detail;

  const allowEditProject = canManageProjects(profile);
  const allowManageTeam = canManageProjectTeam(profile, isCurrentUserMember);
  const allowManageMilestones = canManageMilestones(profile, isCurrentUserMember);
  const allowManageTasks = canManageTasks(profile, isCurrentUserMember);

  const assignableMembers =
    members.length > 0 ? members.map((m) => m.profile) : availableProfiles;

  const activityItems = activity.map((entry) => ({
    id: entry.id,
    entity_type: entry.entity_type,
    action: entry.action,
    created_at: entry.created_at,
    actor_name: entry.actor_name,
    project_code: project.code,
    metadata:
      entry.metadata && typeof entry.metadata === "object" && !Array.isArray(entry.metadata)
        ? (entry.metadata as Record<string, unknown>)
        : {},
  }));

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition-colors hover:text-brand-slate"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Projects</span>
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
                {project.code}
              </span>
              <ProjectStatusBadge status={project.status} />
              <Badge tone="neutral">{SERVICE_LINE_LABELS[project.service_line]}</Badge>
              {(project.assigned_teams ?? []).map((teamKey) => (
                <Badge key={teamKey} tone="orange">
                  Team {TEAM_LABELS[teamKey]}
                </Badge>
              ))}
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
              {project.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Start: {formatShortDate(project.start_date)}
              </span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                Target Delivery: {formatShortDate(project.target_end_date)}
              </span>
            </div>
          </div>

          {allowEditProject ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/projects/${project.id}/settings`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface-card px-4 text-sm font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Edit Project</span>
              </Link>
              {project.status !== "archived" ? (
                <DeleteProjectButton
                  projectId={project.id}
                  projectCode={project.code}
                  projectName={project.name}
                  redirectTo="list"
                  variant="button"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Overview & Overall Progress */}
      <Card>
        <CardContent className="grid gap-6 p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
                Description
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-text-primary">
                {project.description || "No project description recorded yet."}
              </p>
            </div>
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
                Objectives
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                {project.objectives || "No objectives documented yet."}
              </p>
            </div>
          </div>

          <div className="flex flex-col justify-center rounded-lg border border-border-subtle bg-brand-cream-subtle/60 p-4 lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
              Overall Completion
            </p>
            <p className="mt-2 text-3xl font-bold tabular-nums text-brand-slate">
              {project.progress_percentage}%
            </p>
            <div className="mt-3">
              <ProgressBar value={project.progress_percentage} showLabel={false} />
            </div>
            <p className="mt-2.5 text-xs text-text-muted tabular-nums">
              {tasks.filter((t) => t.status === "completed").length} of {tasks.length} tasks
              completed · {milestones.length} milestone{milestones.length === 1 ? "" : "s"}
            </p>
            <p className="mt-1 text-[11px] text-text-muted">
              Calculated automatically from Completed tasks ÷ Total tasks.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Grid: Milestones + Tasks on Left, Team + Activity on Right */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <MilestoneManager
            projectId={project.id}
            milestones={milestones}
            canManageMilestones={allowManageMilestones}
          />

          <ProjectTasksSection
            projectId={project.id}
            projectAssignedTeams={project.assigned_teams ?? []}
            currentUserId={profile.id}
            tasks={tasks}
            milestones={milestones}
            assignees={assignableMembers}
            canManageTasks={allowManageTasks}
            isCurrentUserMember={isCurrentUserMember}
          />
        </div>

        <div className="space-y-6 lg:col-span-5">
          <ProjectTeamPanel
            projectId={project.id}
            assignedTeams={project.assigned_teams ?? []}
            members={members}
            availableProfiles={availableProfiles}
            canManageTeam={allowManageTeam}
          />
          <RecentActivityCard items={activityItems} />
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { DeleteProjectButton } from "@/components/projects/DeleteProjectButton";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";
import { getProjectDetail } from "@/lib/queries/projects";

export const metadata: Metadata = {
  title: "Project Settings",
};

interface ProjectSettingsPageProps {
  params: Promise<{ projectId: string }>;
}

export default async function ProjectSettingsPage({ params }: ProjectSettingsPageProps) {
  const { projectId } = await params;
  const profile = await requireRole(["admin", "project_manager"]);
  const detail = await getProjectDetail(projectId, profile.id);

  if (!detail) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/projects/${detail.project.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition-colors hover:text-brand-slate"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to {detail.project.code}</span>
        </Link>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
          Project Configuration
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate">
          Edit Project Settings
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Update metadata, timeline dates, service line, or archive the project record.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{detail.project.name}</CardTitle>
          <CardDescription>
            All changes are logged automatically to the project activity history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectForm mode="edit" project={detail.project} />
        </CardContent>
      </Card>

      {detail.project.status !== "archived" ? (
        <Card className="border-red-200/80">
          <CardHeader>
            <CardTitle className="text-red-800">Delete Project</CardTitle>
            <CardDescription>
              Remove this project from active portfolio listings, dashboards, and active task views.
              Immutable activity audit logs are preserved.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-text-muted">
              Authorized for Administrators and Project Managers only.
            </p>
            <DeleteProjectButton
              projectId={detail.project.id}
              projectCode={detail.project.code}
              projectName={detail.project.name}
              redirectTo="list"
              variant="button"
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

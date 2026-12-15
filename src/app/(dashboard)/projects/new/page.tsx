import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Register Project",
};

export default async function NewProjectPage() {
  await requireRole(["admin", "project_manager"]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition-colors hover:text-brand-slate"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Projects</span>
        </Link>
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
          Project Registration
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate">
          Register New Project
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Create a centralized project record with scope, objectives, service line, and target
          delivery timeline.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Details</CardTitle>
          <CardDescription>
            Once registered, you can assign team members and structure delivery milestones.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProjectForm mode="create" />
        </CardContent>
      </Card>
    </div>
  );
}

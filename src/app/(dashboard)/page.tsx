import type { Metadata } from "next";
import { AccessDeniedBanner } from "@/components/dashboard/AccessDeniedBanner";
import { DeadlineAlertCard } from "@/components/dashboard/DeadlineAlertCard";
import { KpiGrid } from "@/components/dashboard/KpiGrid";
import { ProjectPortfolioList } from "@/components/dashboard/ProjectPortfolioList";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { canViewAllProjects } from "@/lib/auth/permissions";
import { getDashboardData } from "@/lib/queries/dashboard";

export const metadata: Metadata = {
  title: "Project Dashboard",
};

interface DashboardPageProps {
  searchParams: Promise<{
    error?: string;
  }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [params, profile, data] = await Promise.all([
    searchParams,
    requireAuthenticatedProfile(),
    getDashboardData(),
  ]);

  const isOrgWide = canViewAllProjects(profile);
  const showForbiddenBanner = params.error === "forbidden";

  return (
    <div className="space-y-6">
      {showForbiddenBanner ? <AccessDeniedBanner /> : null}

      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Operations Overview
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Project Dashboard
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {isOrgWide
              ? "Organization-wide visibility into HIRAIYA project delivery, deadlines, and progress."
              : "Real-time delivery status, milestones, and deadlines for your assigned projects."}
          </p>
        </div>
      </div>

      {/* KPI Metrics */}
      <KpiGrid metrics={data.metrics} />

      {/* Project Portfolio Table */}
      <ProjectPortfolioList projects={data.projects} />

      {/* Deadlines & Audit Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <DeadlineAlertCard items={data.deadlineAlerts} />
        <RecentActivityCard items={data.recentActivity} />
      </div>
    </div>
  );
}

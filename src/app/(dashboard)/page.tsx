import type { Metadata } from "next";
import { AccessDeniedBanner } from "@/components/dashboard/AccessDeniedBanner";
import { AdminDashboardView } from "@/components/dashboard/roles/AdminDashboardView";
import { MemberDashboardView } from "@/components/dashboard/roles/MemberDashboardView";
import { ProjectManagerDashboardView } from "@/components/dashboard/roles/ProjectManagerDashboardView";
import { TeamLeaderDashboardView } from "@/components/dashboard/roles/TeamLeaderDashboardView";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  getAdminDashboardData,
  getMemberDashboardData,
  getPmDashboardData,
  getTeamLeaderDashboardData,
} from "@/lib/queries/dashboard-roles";

export const metadata: Metadata = {
  title: "Workspace Dashboard",
};

interface DashboardPageProps {
  searchParams: Promise<{
    error?: string;
  }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [params, profile] = await Promise.all([
    searchParams,
    requireAuthenticatedProfile(),
  ]);

  const showForbiddenBanner = params.error === "forbidden";

  let dashboardContent;

  switch (profile.role) {
    case "admin": {
      const data = await getAdminDashboardData();
      dashboardContent = <AdminDashboardView profile={profile} data={data} />;
      break;
    }
    case "project_manager": {
      const data = await getPmDashboardData();
      dashboardContent = <ProjectManagerDashboardView profile={profile} data={data} />;
      break;
    }
    case "team_leader": {
      const data = await getTeamLeaderDashboardData(profile.id, profile.team);
      dashboardContent = <TeamLeaderDashboardView profile={profile} data={data} />;
      break;
    }
    case "member":
    default: {
      const data = await getMemberDashboardData(profile.id, profile.team);
      dashboardContent = <MemberDashboardView profile={profile} data={data} />;
      break;
    }
  }

  return (
    <div className="space-y-6">
      {showForbiddenBanner ? <AccessDeniedBanner /> : null}
      {dashboardContent}
    </div>
  );
}

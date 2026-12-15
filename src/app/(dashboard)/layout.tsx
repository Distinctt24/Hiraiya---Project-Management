import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getUnreadNotificationCount } from "@/lib/queries/collaboration";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const [profile, unreadCount] = await Promise.all([
    requireAuthenticatedProfile(),
    getUnreadNotificationCount(),
  ]);

  return (
    <DashboardShell profile={profile} unreadNotificationCount={unreadCount}>
      {children}
    </DashboardShell>
  );
}

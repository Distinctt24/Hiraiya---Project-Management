import type { UserRole } from "@/types/domain";

export type NavIconKey =
  | "dashboard"
  | "projects"
  | "tasks"
  | "deadlines"
  | "analytics"
  | "activity"
  | "team";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconKey;
  ready: boolean;
  allowedRoles?: UserRole[];
  phaseHint?: string;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: "dashboard",
    ready: true,
  },
  {
    label: "Projects",
    href: "/projects",
    icon: "projects",
    ready: true,
  },
  {
    label: "Tasks",
    href: "/tasks",
    icon: "tasks",
    ready: true,
  },
  {
    label: "Deadlines",
    href: "/deadlines",
    icon: "deadlines",
    ready: true,
  },
  {
    label: "Team",
    href: "/team",
    icon: "team",
    ready: true,
  },
  {
    label: "Activity",
    href: "/activity",
    icon: "activity",
    ready: true,
  },
  {
    label: "Analytics",
    href: "/analytics",
    icon: "analytics",
    ready: true,
    allowedRoles: ["admin", "project_manager", "team_leader"],
  },
];

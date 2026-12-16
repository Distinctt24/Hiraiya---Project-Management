import type { BadgeTone } from "@/components/ui/Badge";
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

export interface NavGroup {
  heading: string;
  items: NavItem[];
}

export interface RoleWorkspaceMeta {
  badgeLabel: string;
  badgeTone: BadgeTone;
  kicker: string;
  scopeDescription: string;
}

export const ROLE_WORKSPACE_META: Record<UserRole, RoleWorkspaceMeta> = {
  admin: {
    badgeLabel: "Organization Admin",
    badgeTone: "slate",
    kicker: "Organization Control Center",
    scopeDescription: "Organization-wide governance, account oversight, and portfolio delivery health.",
  },
  project_manager: {
    badgeLabel: "Portfolio Operations",
    badgeTone: "progress",
    kicker: "Project Operations",
    scopeDescription: "Organization-wide portfolio delivery, milestones, schedules, and team workload.",
  },
  team_leader: {
    badgeLabel: "Team Execution · Assigned",
    badgeTone: "review",
    kicker: "Team Execution",
    scopeDescription: "Assigned project delivery, review approvals, and team task coordination.",
  },
  member: {
    badgeLabel: "Personal Workspace",
    badgeTone: "neutral",
    kicker: "Personal Workspace",
    scopeDescription: "Your assigned tasks, upcoming deadlines, and project updates.",
  },
};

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

const ROLE_NAV_GROUPS: Record<UserRole, NavGroup[]> = {
  admin: [
    {
      heading: "Control Center",
      items: [
        { label: "Control Center", href: "/", icon: "dashboard", ready: true },
        { label: "Projects", href: "/projects", icon: "projects", ready: true },
        { label: "Tasks", href: "/tasks", icon: "tasks", ready: true },
        { label: "Deadlines", href: "/deadlines", icon: "deadlines", ready: true },
      ],
    },
    {
      heading: "Governance & Insights",
      items: [
        { label: "Team & Accounts", href: "/team", icon: "team", ready: true },
        {
          label: "Analytics & Reports",
          href: "/analytics",
          icon: "analytics",
          ready: true,
          allowedRoles: ["admin", "project_manager", "team_leader"],
        },
        { label: "Audit Activity", href: "/activity", icon: "activity", ready: true },
      ],
    },
  ],
  project_manager: [
    {
      heading: "Portfolio Delivery",
      items: [
        { label: "Operations", href: "/", icon: "dashboard", ready: true },
        { label: "Projects", href: "/projects", icon: "projects", ready: true },
        { label: "Tasks", href: "/tasks", icon: "tasks", ready: true },
        { label: "Deadlines", href: "/deadlines", icon: "deadlines", ready: true },
      ],
    },
    {
      heading: "Insights & Team",
      items: [
        {
          label: "Analytics & Reports",
          href: "/analytics",
          icon: "analytics",
          ready: true,
          allowedRoles: ["admin", "project_manager", "team_leader"],
        },
        { label: "Team Directory", href: "/team", icon: "team", ready: true },
        { label: "Activity Log", href: "/activity", icon: "activity", ready: true },
      ],
    },
  ],
  team_leader: [
    {
      heading: "Team Execution",
      items: [
        { label: "Team Hub", href: "/", icon: "dashboard", ready: true },
        { label: "My Projects", href: "/projects", icon: "projects", ready: true },
        { label: "Team Tasks", href: "/tasks", icon: "tasks", ready: true },
        { label: "Deadlines", href: "/deadlines", icon: "deadlines", ready: true },
      ],
    },
    {
      heading: "Tracking",
      items: [
        {
          label: "Team Analytics",
          href: "/analytics",
          icon: "analytics",
          ready: true,
          allowedRoles: ["admin", "project_manager", "team_leader"],
        },
        { label: "Team Directory", href: "/team", icon: "team", ready: true },
        { label: "Project Activity", href: "/activity", icon: "activity", ready: true },
      ],
    },
  ],
  member: [
    {
      heading: "My Workspace",
      items: [
        { label: "My Workspace", href: "/", icon: "dashboard", ready: true },
        { label: "My Tasks", href: "/tasks?assignee=mine", icon: "tasks", ready: true },
        { label: "My Deadlines", href: "/deadlines?scope=mine", icon: "deadlines", ready: true },
        { label: "My Projects", href: "/projects", icon: "projects", ready: true },
      ],
    },
    {
      heading: "Collaboration",
      items: [
        { label: "Team Directory", href: "/team", icon: "team", ready: true },
        { label: "Project Activity", href: "/activity", icon: "activity", ready: true },
      ],
    },
  ],
};

/**
 * Returns grouped, role-tailored sidebar navigation strictly filtered by `allowedRoles`.
 */
export function getNavGroupsForRole(role: UserRole): NavGroup[] {
  const groups = ROLE_NAV_GROUPS[role] ?? ROLE_NAV_GROUPS.member;
  return groups
    .map((group) => ({
      heading: group.heading,
      items: group.items.filter(
        (item) => !item.allowedRoles || item.allowedRoles.includes(role)
      ),
    }))
    .filter((group) => group.items.length > 0);
}

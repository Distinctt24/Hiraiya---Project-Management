export type UserRole = "admin" | "project_manager" | "team_leader" | "member";

export type UserDepartment =
  | "management"
  | "project_management"
  | "engineering"
  | "design"
  | "operations"
  | "general";

export const INTERNSHIP_TEAMS = [
  "kizuna",
  "kaizen",
  "hikari",
  "takumi",
  "mirai",
] as const;

export type InternshipTeam = (typeof INTERNSHIP_TEAMS)[number];

export type ServiceLine =
  | "digital_foundations"
  | "bespoke_experiences"
  | "business_software"
  | "automation_ai"
  | "design_brand"
  | "growth_support";

export type ProjectStatus = "pending" | "ongoing" | "on_hold" | "completed" | "archived";

export type MilestoneStatus = "not_started" | "in_progress" | "completed";

export type TaskStatus = "todo" | "in_progress" | "review" | "completed";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: "Management / Admin",
  project_manager: "Project Manager",
  team_leader: "Team Leader",
  member: "Team Member",
};

export const DEPARTMENT_LABELS: Record<UserDepartment, string> = {
  management: "Management",
  project_management: "Project Management",
  engineering: "Engineering",
  design: "Design",
  operations: "Operations",
  general: "General",
};

export const TEAM_LABELS: Record<InternshipTeam, string> = {
  kizuna: "Kizuna",
  kaizen: "Kaizen",
  hikari: "Hikari",
  takumi: "Takumi",
  mirai: "Mirai",
};

export function isInternshipTeam(value: string | null | undefined): value is InternshipTeam {
  return Boolean(value && (INTERNSHIP_TEAMS as readonly string[]).includes(value));
}

export function formatTeamLabel(team: InternshipTeam | null | undefined): string {
  return team ? TEAM_LABELS[team] : "Unassigned";
}

export const SERVICE_LINE_LABELS: Record<ServiceLine, string> = {
  digital_foundations: "Digital Foundations",
  bespoke_experiences: "Bespoke Experiences",
  business_software: "Business Software",
  automation_ai: "Automation & AI",
  design_brand: "Design & Brand",
  growth_support: "Growth & Support",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  pending: "Pending",
  ongoing: "Ongoing",
  on_hold: "On Hold",
  completed: "Completed",
  archived: "Archived",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "To Do",
  in_progress: "In Progress",
  review: "Review",
  completed: "Completed",
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Critical",
};

export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

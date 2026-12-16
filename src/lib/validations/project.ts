import { z } from "zod";
import { INTERNSHIP_TEAMS, type InternshipTeam } from "@/types/domain";

const SERVICE_LINES = [
  "digital_foundations",
  "bespoke_experiences",
  "business_software",
  "automation_ai",
  "design_brand",
  "growth_support",
] as const;

const PROJECT_STATUSES = [
  "pending",
  "ongoing",
  "on_hold",
  "completed",
  "archived",
] as const;

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Date must be in YYYY-MM-DD format.",
  });

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalSelectedTeam = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v): v is InternshipTeam | null =>
      v === null || (INTERNSHIP_TEAMS as readonly string[]).includes(v),
    { message: "Select a valid official HIRAIYA team." }
  );

const baseProjectSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, "Code must be 2–20 uppercase letters, numbers, or hyphens (e.g., HIR-004)."),
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(120, "Project name must be 120 characters or fewer."),
  description: optionalText,
  objectives: optionalText,
  service_line: z.enum(SERVICE_LINES, {
    errorMap: () => ({ message: "Select a valid HIRAIYA service line." }),
  }),
  status: z.enum(PROJECT_STATUSES).default("pending"),
  assigned_teams: z.array(z.enum(INTERNSHIP_TEAMS)).default([]),
  start_date: optionalDateString,
  target_end_date: optionalDateString,
});

export const createProjectSchema = baseProjectSchema.refine(
  (data) => {
    if (data.start_date && data.target_end_date) {
      return data.target_end_date >= data.start_date;
    }
    return true;
  },
  {
    message: "Target end date must be on or after the start date.",
    path: ["target_end_date"],
  }
);

export const updateProjectSchema = baseProjectSchema
  .extend({
    project_id: z.string().uuid("Invalid project ID."),
  })
  .refine(
    (data) => {
      if (data.start_date && data.target_end_date) {
        return data.target_end_date >= data.start_date;
      }
      return true;
    },
    {
      message: "Target end date must be on or after the start date.",
      path: ["target_end_date"],
    }
  );

export const assignMemberSchema = z.object({
  project_id: z.string().uuid("Invalid project ID."),
  user_id: z.string().uuid("Select a valid team member."),
  selected_team: optionalSelectedTeam,
  is_lead: z.boolean().default(false),
});

export const removeMemberSchema = z.object({
  project_id: z.string().uuid("Invalid project ID."),
  user_id: z.string().uuid("Invalid user ID."),
});

export const deleteProjectSchema = z.object({
  project_id: z.string().uuid("Invalid project ID."),
  redirect_to: z.enum(["list", "none"]).default("none"),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

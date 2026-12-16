import { z } from "zod";
import { INTERNSHIP_TEAMS, type InternshipTeam } from "@/types/domain";

const USER_ROLES = ["admin", "project_manager", "team_leader", "member"] as const;
const USER_DEPARTMENTS = [
  "management",
  "project_management",
  "engineering",
  "design",
  "operations",
  "general",
] as const;

const optionalTeamSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v): v is InternshipTeam | null =>
      v === null || (INTERNSHIP_TEAMS as readonly string[]).includes(v),
    { message: "Select one of the five official HIRAIYA teams or leave unassigned." }
  );

export const createUserSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid company email address."),
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  password: z
    .string()
    .min(10, "Temporary password must be at least 10 characters.")
    .max(72, "Password must be 72 characters or fewer."),
  role: z.enum(USER_ROLES),
  department: z.enum(USER_DEPARTMENTS),
  team: optionalTeamSchema,
  job_title: z
    .string()
    .trim()
    .max(80, "Job title must be 80 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateUserAccountSchema = z.object({
  user_id: z.string().uuid("Invalid user ID."),
  role: z.enum(USER_ROLES),
  department: z.enum(USER_DEPARTMENTS),
  team: optionalTeamSchema,
  job_title: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  is_active: z.boolean(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserAccountInput = z.infer<typeof updateUserAccountSchema>;

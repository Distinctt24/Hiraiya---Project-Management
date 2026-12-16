import { z } from "zod";
import { INTERNSHIP_TEAMS, type InternshipTeam } from "@/types/domain";

const TASK_STATUSES = ["todo", "in_progress", "review", "completed"] as const;
const TASK_PRIORITIES = ["low", "medium", "high", "urgent"] as const;

const optionalSelectedTeam = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val): val is InternshipTeam | null =>
      val === null || (INTERNSHIP_TEAMS as readonly string[]).includes(val),
    { message: "Select a valid official HIRAIYA team." }
  );

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => val === null || z.string().uuid().safeParse(val).success, {
    message: "Select a valid record.",
  });

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Deadline must be in YYYY-MM-DD format.",
  });

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createTaskSchema = z.object({
  project_id: z.string().uuid("Select a valid project."),
  milestone_id: optionalUuid,
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(160, "Task title must be 160 characters or fewer."),
  description: optionalText,
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  selected_team: optionalSelectedTeam,
  assignee_id: optionalUuid,
  due_date: optionalDateString,
});

export const updateTaskSchema = z.object({
  task_id: z.string().uuid("Invalid task ID."),
  project_id: z.string().uuid("Invalid project ID."),
  milestone_id: optionalUuid,
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(160, "Task title must be 160 characters or fewer."),
  description: optionalText,
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  selected_team: optionalSelectedTeam,
  assignee_id: optionalUuid,
  due_date: optionalDateString,
});

export const updateTaskStatusSchema = z.object({
  task_id: z.string().uuid("Invalid task ID."),
  status: z.enum(TASK_STATUSES),
});

export const deleteTaskSchema = z.object({
  task_id: z.string().uuid("Invalid task ID."),
  project_id: z.string().uuid("Invalid project ID."),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

import { z } from "zod";

const MILESTONE_STATUSES = ["not_started", "in_progress", "completed"] as const;

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
    message: "Due date must be in YYYY-MM-DD format.",
  });

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createMilestoneSchema = z.object({
  project_id: z.string().uuid("Invalid project ID."),
  title: z
    .string()
    .trim()
    .min(2, "Milestone title must be at least 2 characters.")
    .max(120, "Milestone title must be 120 characters or fewer."),
  description: optionalText,
  due_date: optionalDateString,
  sort_order: z.coerce
    .number()
    .int("Order must be a whole number.")
    .min(0, "Order must be 0 or greater.")
    .max(999, "Order must be 999 or less.")
    .default(0),
});

export const updateMilestoneSchema = z.object({
  milestone_id: z.string().uuid("Invalid milestone ID."),
  project_id: z.string().uuid("Invalid project ID."),
  title: z
    .string()
    .trim()
    .min(2, "Milestone title must be at least 2 characters.")
    .max(120, "Milestone title must be 120 characters or fewer."),
  description: optionalText,
  status: z.enum(MILESTONE_STATUSES),
  due_date: optionalDateString,
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
});

export const deleteMilestoneSchema = z.object({
  milestone_id: z.string().uuid("Invalid milestone ID."),
  project_id: z.string().uuid("Invalid project ID."),
});

export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;

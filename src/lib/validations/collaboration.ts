import { z } from "zod";

export const createCommentSchema = z.object({
  task_id: z.string().uuid("Invalid task ID."),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});

export const updateCommentSchema = z.object({
  comment_id: z.string().uuid("Invalid comment ID."),
  task_id: z.string().uuid("Invalid task ID."),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});

export const deleteCommentSchema = z.object({
  comment_id: z.string().uuid("Invalid comment ID."),
  task_id: z.string().uuid("Invalid task ID."),
});

export const markNotificationReadSchema = z.object({
  notification_id: z.string().uuid("Invalid notification ID."),
  is_read: z.boolean().default(true),
});

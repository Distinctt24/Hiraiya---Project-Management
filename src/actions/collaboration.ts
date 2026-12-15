"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/auth/permissions";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { dispatchInAppNotifications } from "@/lib/queries/notify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createCommentSchema,
  deleteCommentSchema,
  markNotificationReadSchema,
  updateCommentSchema,
} from "@/lib/validations/collaboration";
import type { ActionResult } from "@/types/domain";

export async function createCommentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = createCommentSchema.safeParse({
    task_id: String(formData.get("task_id") ?? ""),
    body: String(formData.get("body") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please enter a comment.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  // Verify task access via RLS before inserting
  const { data: task } = await supabase
    .from("tasks")
    .select("id, project_id, title, assignee_id, created_by")
    .eq("id", parsed.data.task_id)
    .single();

  if (!task) {
    return { success: false, error: "Task not found or access denied." };
  }

  const { data: comment, error } = await supabase
    .from("task_comments")
    .insert({
      task_id: task.id,
      author_id: profile.id,
      body: parsed.data.body,
    })
    .select("id")
    .single();

  if (error || !comment) {
    return { success: false, error: error?.message ?? "Failed to post comment." };
  }

  await supabase.from("activity_logs").insert({
    project_id: task.project_id,
    entity_type: "task",
    entity_id: task.id,
    action: "commented",
    actor_id: profile.id,
    metadata: { title: task.title },
  });

  await dispatchInAppNotifications({
    recipientIds: [task.assignee_id, task.created_by],
    actorId: profile.id,
    projectId: task.project_id,
    taskId: task.id,
    type: "comment_added",
    message: `${profile.full_name} commented on "${task.title}"`,
  });

  revalidatePath(`/tasks/${task.id}`);
  revalidatePath("/activity");
  revalidatePath("/notifications");
  return { success: true };
}

export async function updateCommentAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = updateCommentSchema.safeParse({
    comment_id: String(formData.get("comment_id") ?? ""),
    task_id: String(formData.get("task_id") ?? ""),
    body: String(formData.get("body") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Comment cannot be empty.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("task_comments")
    .select("id, author_id")
    .eq("id", parsed.data.comment_id)
    .single();

  if (!existing || existing.author_id !== profile.id) {
    return { success: false, error: "You can only edit your own comments." };
  }

  const { error } = await supabase
    .from("task_comments")
    .update({ body: parsed.data.body })
    .eq("id", parsed.data.comment_id)
    .eq("author_id", profile.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/tasks/${parsed.data.task_id}`);
  return { success: true };
}

export async function deleteCommentAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = deleteCommentSchema.safeParse({
    comment_id: String(formData.get("comment_id") ?? ""),
    task_id: String(formData.get("task_id") ?? ""),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid comment delete request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("task_comments")
    .select("id, author_id")
    .eq("id", parsed.data.comment_id)
    .single();

  if (!existing || (existing.author_id !== profile.id && !isAdmin(profile))) {
    return { success: false, error: "You do not have permission to delete this comment." };
  }

  const { error } = await supabase
    .from("task_comments")
    .delete()
    .eq("id", parsed.data.comment_id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/tasks/${parsed.data.task_id}`);
  return { success: true };
}

export async function markNotificationReadAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = markNotificationReadSchema.safeParse({
    notification_id: String(formData.get("notification_id") ?? ""),
    is_read: formData.get("is_read") !== "false",
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid notification request." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: parsed.data.is_read })
    .eq("id", parsed.data.notification_id)
    .eq("recipient_id", profile.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { success: true };
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("recipient_id", profile.id)
    .eq("is_read", false);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { success: true };
}

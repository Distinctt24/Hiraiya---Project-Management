import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { dedupeNotificationRecipients } from "@/lib/utils/notifications";
import type { NotificationRow } from "@/types/database";

export interface DispatchNotificationInput {
  recipientIds: (string | null | undefined)[];
  actorId: string;
  projectId: string;
  taskId?: string | null;
  type: NotificationRow["type"];
  message: string;
}

/**
 * Safely dispatches in-app notifications:
 * 1. Deduplicates recipients and excludes the acting user.
 * 2. Verifies each recipient actually has project authorization (active admin/PM or project member)
 *    to guarantee zero cross-project information leakage.
 * 3. Avoids duplicate unread notifications for the same (recipient, task, type) event.
 */
export async function dispatchInAppNotifications(input: DispatchNotificationInput): Promise<void> {
  const uniqueCandidates = dedupeNotificationRecipients(input.recipientIds, input.actorId);
  if (uniqueCandidates.length === 0) return;

  const supabase = await createSupabaseServerClient();

  const [profilesRes, membersRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, role, is_active")
      .in("id", uniqueCandidates)
      .eq("is_active", true),
    supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", input.projectId)
      .in("user_id", uniqueCandidates),
  ]);

  const memberIds = new Set((membersRes.data ?? []).map((m) => m.user_id));
  const authorizedRecipients = (profilesRes.data ?? [])
    .filter(
      (p) =>
        p.role === "admin" ||
        p.role === "project_manager" ||
        memberIds.has(p.id)
    )
    .map((p) => p.id);

  if (authorizedRecipients.length === 0) return;

  // Deduplicate: skip recipients who already have an identical unread notification
  let existingRecipientIds = new Set<string>();
  if (input.taskId) {
    const { data: existing } = await supabase
      .from("notifications")
      .select("recipient_id")
      .in("recipient_id", authorizedRecipients)
      .eq("task_id", input.taskId)
      .eq("type", input.type)
      .eq("is_read", false);

    existingRecipientIds = new Set((existing ?? []).map((r) => r.recipient_id));
  }

  const rowsToInsert = authorizedRecipients
    .filter((id) => !existingRecipientIds.has(id))
    .map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: input.actorId,
      project_id: input.projectId,
      task_id: input.taskId ?? null,
      type: input.type,
      message: input.message,
    }));

  if (rowsToInsert.length > 0) {
    await supabase.from("notifications").insert(rowsToInsert);
  }
}

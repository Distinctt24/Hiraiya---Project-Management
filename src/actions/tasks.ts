"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageTasks, canTransitionTaskStatus } from "@/lib/auth/permissions";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { dispatchInAppNotifications } from "@/lib/queries/notify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createTaskSchema,
  deleteTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "@/lib/validations/task";
import type { ActionResult } from "@/types/domain";

function revalidateTaskPaths(projectId: string, taskId?: string) {
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/tasks");
  revalidatePath("/deadlines");
  revalidatePath("/analytics");
  revalidatePath("/activity");
  revalidatePath("/notifications");
  if (taskId) {
    revalidatePath(`/tasks/${taskId}`);
  }
}

/**
 * Ensures an assigned user is a member of the task's project so RLS and task status
 * transitions work reliably for Members and Team Leaders.
 * Safe because callers have already passed `canManageTasks` (= `canManageProjectTeam`).
 */
async function ensureAssigneeProjectMembership(params: {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  projectId: string;
  assigneeId: string | null;
  assignedBy: string;
}) {
  if (!params.assigneeId) return;
  const { data: existingMember } = await params.supabase
    .from("project_members")
    .select("id")
    .eq("project_id", params.projectId)
    .eq("user_id", params.assigneeId)
    .maybeSingle();

  if (!existingMember) {
    await params.supabase.from("project_members").insert({
      project_id: params.projectId,
      user_id: params.assigneeId,
      is_lead: false,
      assigned_by: params.assignedBy,
    });
  }
}

export async function createTaskAction(
  _prevState: ActionResult<{ id: string }>,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = createTaskSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    milestone_id: String(formData.get("milestone_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    status: String(formData.get("status") ?? "todo"),
    priority: String(formData.get("priority") ?? "medium"),
    selected_team: String(formData.get("selected_team") ?? ""),
    assignee_id: String(formData.get("assignee_id") ?? ""),
    due_date: String(formData.get("due_date") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted task fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageTasks(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "Only Administrators, Project Managers, and assigned Team Leaders can create tasks.",
    };
  }

  const { selected_team, ...taskInsertFields } = parsed.data;

  if (taskInsertFields.assignee_id) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, is_active, team, role")
      .eq("id", taskInsertFields.assignee_id)
      .single();

    if (!targetProfile || !targetProfile.is_active) {
      return {
        success: false,
        error: "Only active HIRAIYA personnel can be assigned to tasks.",
      };
    }

    if (selected_team && targetProfile.team !== selected_team) {
      return {
        success: false,
        error: "The selected assignee does not belong to the selected internship team.",
      };
    }

    const { data: projectRow } = await supabase
      .from("projects")
      .select("assigned_teams")
      .eq("id", taskInsertFields.project_id)
      .single();

    const assignedTeams = projectRow?.assigned_teams ?? [];
    if (assignedTeams.length > 0 && targetProfile.role !== "admin" && targetProfile.role !== "project_manager") {
      const { data: targetMembership } = await supabase
        .from("project_members")
        .select("id")
        .eq("project_id", taskInsertFields.project_id)
        .eq("user_id", targetProfile.id)
        .maybeSingle();

      if (!targetMembership && (!targetProfile.team || !assignedTeams.includes(targetProfile.team))) {
        return {
          success: false,
          error: "Selected assignee must belong to one of the project's assigned teams or already be a project member.",
        };
      }
    }
  }

  const { data: created, error } = await supabase
    .from("tasks")
    .insert({
      ...taskInsertFields,
      created_by: profile.id,
    })
    .select("id, title, assignee_id, status, priority")
    .single();

  if (error || !created) {
    return { success: false, error: error?.message ?? "Failed to create task." };
  }

  await ensureAssigneeProjectMembership({
    supabase,
    projectId: parsed.data.project_id,
    assigneeId: created.assignee_id,
    assignedBy: profile.id,
  });

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "task",
    entity_id: created.id,
    action: "created",
    actor_id: profile.id,
    metadata: {
      title: created.title,
      status: created.status,
      priority: created.priority,
    },
  });

  if (created.assignee_id) {
    await dispatchInAppNotifications({
      recipientIds: [created.assignee_id],
      actorId: profile.id,
      projectId: parsed.data.project_id,
      taskId: created.id,
      type: "task_assigned",
      message: `${profile.full_name} assigned you to "${created.title}"`,
    });
  }

  revalidateTaskPaths(parsed.data.project_id, created.id);
  return { success: true, data: { id: created.id } };
}

export async function updateTaskAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = updateTaskSchema.safeParse({
    task_id: String(formData.get("task_id") ?? ""),
    project_id: String(formData.get("project_id") ?? ""),
    milestone_id: String(formData.get("milestone_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    status: String(formData.get("status") ?? "todo"),
    priority: String(formData.get("priority") ?? "medium"),
    selected_team: String(formData.get("selected_team") ?? ""),
    assignee_id: String(formData.get("assignee_id") ?? ""),
    due_date: String(formData.get("due_date") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted task fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("tasks")
    .select("id, project_id, title, status, assignee_id")
    .eq("id", parsed.data.task_id)
    .single();

  if (fetchError || !existing || existing.project_id !== parsed.data.project_id) {
    return { success: false, error: "Task not found or access denied." };
  }

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", existing.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageTasks(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to edit task details or reassign this task.",
    };
  }

  const { task_id, project_id, selected_team, ...fields } = parsed.data;

  if (fields.assignee_id) {
    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, is_active, team, role")
      .eq("id", fields.assignee_id)
      .single();

    if (!targetProfile || !targetProfile.is_active) {
      return {
        success: false,
        error: "Only active HIRAIYA personnel can be assigned to tasks.",
      };
    }

    if (selected_team && targetProfile.team !== selected_team) {
      return {
        success: false,
        error: "The selected assignee does not belong to the selected internship team.",
      };
    }

    const { data: projectRow } = await supabase
      .from("projects")
      .select("assigned_teams")
      .eq("id", project_id)
      .single();

    const assignedTeams = projectRow?.assigned_teams ?? [];
    if (assignedTeams.length > 0 && targetProfile.role !== "admin" && targetProfile.role !== "project_manager") {
      const { data: targetMembership } = await supabase
        .from("project_members")
        .select("id")
        .eq("project_id", project_id)
        .eq("user_id", targetProfile.id)
        .maybeSingle();

      if (!targetMembership && (!targetProfile.team || !assignedTeams.includes(targetProfile.team))) {
        return {
          success: false,
          error: "Selected assignee must belong to one of the project's assigned teams or already be a project member.",
        };
      }
    }
  }

  const { data: updated, error } = await supabase
    .from("tasks")
    .update(fields)
    .eq("id", task_id)
    .eq("project_id", project_id)
    .select("id, title, status, assignee_id")
    .single();

  if (error || !updated) {
    return { success: false, error: error?.message ?? "Failed to update task." };
  }

  if (existing.assignee_id !== updated.assignee_id && updated.assignee_id) {
    await ensureAssigneeProjectMembership({
      supabase,
      projectId: project_id,
      assigneeId: updated.assignee_id,
      assignedBy: profile.id,
    });
  }

  // Record specific, auditable activity entries
  if (existing.status !== updated.status) {
    await supabase.from("activity_logs").insert({
      project_id,
      entity_type: "task",
      entity_id: updated.id,
      action: "status_changed",
      actor_id: profile.id,
      metadata: {
        title: updated.title,
        from: existing.status,
        to: updated.status,
      },
    });
  } else if (existing.assignee_id !== updated.assignee_id) {
    await supabase.from("activity_logs").insert({
      project_id,
      entity_type: "task",
      entity_id: updated.id,
      action: "reassigned",
      actor_id: profile.id,
      metadata: {
        title: updated.title,
        from_assignee: existing.assignee_id,
        to_assignee: updated.assignee_id,
      },
    });
  } else {
    await supabase.from("activity_logs").insert({
      project_id,
      entity_type: "task",
      entity_id: updated.id,
      action: "updated",
      actor_id: profile.id,
      metadata: { title: updated.title },
    });
  }

  if (existing.assignee_id !== updated.assignee_id && updated.assignee_id) {
    await dispatchInAppNotifications({
      recipientIds: [updated.assignee_id],
      actorId: profile.id,
      projectId: project_id,
      taskId: updated.id,
      type: "task_assigned",
      message: `${profile.full_name} assigned you to "${updated.title}"`,
    });
  }

  if (existing.status !== updated.status && updated.status === "completed" && updated.assignee_id) {
    await dispatchInAppNotifications({
      recipientIds: [updated.assignee_id],
      actorId: profile.id,
      projectId: project_id,
      taskId: updated.id,
      type: "status_completed",
      message: `${profile.full_name} marked "${updated.title}" as Completed`,
    });
  }

  revalidateTaskPaths(project_id, task_id);
  return { success: true };
}

export async function updateTaskStatusAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = updateTaskStatusSchema.safeParse({
    task_id: String(formData.get("task_id") ?? ""),
    status: String(formData.get("status") ?? ""),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid task status update." };
  }

  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("tasks")
    .select("id, project_id, title, status, assignee_id")
    .eq("id", parsed.data.task_id)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "Task not found or access denied." };
  }

  if (existing.status === parsed.data.status) {
    return { success: true };
  }

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", existing.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  const allowed = canTransitionTaskStatus({
    actor: profile,
    isProjectMember: Boolean(callerMembership),
    assigneeId: existing.assignee_id,
    currentStatus: existing.status,
    nextStatus: parsed.data.status,
  });

  if (!allowed) {
    return {
      success: false,
      error:
        "You are not authorized to perform this status transition. Team members can update assigned tasks up to Review.",
    };
  }

  const { error } = await supabase
    .from("tasks")
    .update({ status: parsed.data.status })
    .eq("id", existing.id);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("activity_logs").insert({
    project_id: existing.project_id,
    entity_type: "task",
    entity_id: existing.id,
    action: "status_changed",
    actor_id: profile.id,
    metadata: {
      title: existing.title,
      from: existing.status,
      to: parsed.data.status,
    },
  });

  if (parsed.data.status === "review") {
    const { data: leads } = await supabase
      .from("project_members")
      .select("user_id")
      .eq("project_id", existing.project_id)
      .eq("is_lead", true);

    await dispatchInAppNotifications({
      recipientIds: (leads ?? []).map((l) => l.user_id),
      actorId: profile.id,
      projectId: existing.project_id,
      taskId: existing.id,
      type: "status_review",
      message: `${profile.full_name} submitted "${existing.title}" for Review`,
    });
  } else if (parsed.data.status === "completed" && existing.assignee_id) {
    await dispatchInAppNotifications({
      recipientIds: [existing.assignee_id],
      actorId: profile.id,
      projectId: existing.project_id,
      taskId: existing.id,
      type: "status_completed",
      message: `${profile.full_name} approved "${existing.title}" as Completed`,
    });
  }

  revalidateTaskPaths(existing.project_id, existing.id);
  return { success: true };
}

export async function deleteTaskAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = deleteTaskSchema.safeParse({
    task_id: String(formData.get("task_id") ?? ""),
    project_id: String(formData.get("project_id") ?? ""),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid delete request." };
  }

  const redirectTo = String(formData.get("redirect_to") ?? "");
  const supabase = await createSupabaseServerClient();

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageTasks(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "Only Administrators, Project Managers, and assigned Team Leaders can delete tasks.",
    };
  }

  const { data: existing } = await supabase
    .from("tasks")
    .select("title")
    .eq("id", parsed.data.task_id)
    .eq("project_id", parsed.data.project_id)
    .single();

  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", parsed.data.task_id)
    .eq("project_id", parsed.data.project_id);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "task",
    entity_id: parsed.data.task_id,
    action: "deleted",
    actor_id: profile.id,
    metadata: { title: existing?.title ?? "Task" },
  });

  revalidateTaskPaths(parsed.data.project_id);

  if (redirectTo === "project") {
    redirect(`/projects/${parsed.data.project_id}`);
  }
  return { success: true };
}

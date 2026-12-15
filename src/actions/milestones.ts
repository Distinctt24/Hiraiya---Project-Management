"use server";

import { revalidatePath } from "next/cache";
import { canManageMilestones } from "@/lib/auth/permissions";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createMilestoneSchema,
  deleteMilestoneSchema,
  updateMilestoneSchema,
} from "@/lib/validations/milestone";
import type { ActionResult } from "@/types/domain";

export async function createMilestoneAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = createMilestoneSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    due_date: String(formData.get("due_date") ?? ""),
    sort_order: formData.get("sort_order") ?? 0,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted milestone fields.",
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

  if (!canManageMilestones(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to create milestones on this project.",
    };
  }

  const { data: created, error } = await supabase
    .from("milestones")
    .insert({
      ...parsed.data,
      created_by: profile.id,
    })
    .select("id, title")
    .single();

  if (error || !created) {
    return { success: false, error: error?.message ?? "Failed to create milestone." };
  }

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "milestone",
    entity_id: created.id,
    action: "created",
    actor_id: profile.id,
    metadata: { title: created.title },
  });

  revalidatePath(`/projects/${parsed.data.project_id}`);
  revalidatePath("/projects");
  return { success: true };
}

export async function updateMilestoneAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = updateMilestoneSchema.safeParse({
    milestone_id: String(formData.get("milestone_id") ?? ""),
    project_id: String(formData.get("project_id") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    status: String(formData.get("status") ?? "not_started"),
    due_date: String(formData.get("due_date") ?? ""),
    sort_order: formData.get("sort_order") ?? 0,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please check the milestone details.",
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

  if (!canManageMilestones(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to update milestones on this project.",
    };
  }

  const { milestone_id, project_id, ...fields } = parsed.data;
  const { data: updated, error } = await supabase
    .from("milestones")
    .update(fields)
    .eq("id", milestone_id)
    .eq("project_id", project_id)
    .select("id, title, status")
    .single();

  if (error || !updated) {
    return { success: false, error: error?.message ?? "Failed to update milestone." };
  }

  await supabase.from("activity_logs").insert({
    project_id,
    entity_type: "milestone",
    entity_id: updated.id,
    action: "updated",
    actor_id: profile.id,
    metadata: { title: updated.title, status: updated.status },
  });

  revalidatePath(`/projects/${project_id}`);
  return { success: true };
}

export async function deleteMilestoneAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = deleteMilestoneSchema.safeParse({
    milestone_id: String(formData.get("milestone_id") ?? ""),
    project_id: String(formData.get("project_id") ?? ""),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid milestone delete request." };
  }

  const supabase = await createSupabaseServerClient();

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageMilestones(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to delete milestones on this project.",
    };
  }

  const { data: existing } = await supabase
    .from("milestones")
    .select("title")
    .eq("id", parsed.data.milestone_id)
    .eq("project_id", parsed.data.project_id)
    .single();

  const { error } = await supabase
    .from("milestones")
    .delete()
    .eq("id", parsed.data.milestone_id)
    .eq("project_id", parsed.data.project_id);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "milestone",
    entity_id: parsed.data.milestone_id,
    action: "deleted",
    actor_id: profile.id,
    metadata: { title: existing?.title ?? "Milestone" },
  });

  revalidatePath(`/projects/${parsed.data.project_id}`);
  revalidatePath("/projects");
  return { success: true };
}

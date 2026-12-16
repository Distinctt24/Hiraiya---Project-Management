"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  canArchiveProject,
  canManageProjects,
  canManageProjectTeam,
} from "@/lib/auth/permissions";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assignMemberSchema,
  createProjectSchema,
  deleteProjectSchema,
  removeMemberSchema,
  updateProjectSchema,
} from "@/lib/validations/project";
import type { ActionResult } from "@/types/domain";

export async function createProjectAction(
  _prevState: ActionResult<{ id: string }>,
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }
  if (!canManageProjects(profile)) {
    return {
      success: false,
      error: "Only Administrators and Project Managers can register new projects.",
    };
  }

  const parsed = createProjectSchema.safeParse({
    code: String(formData.get("code") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    objectives: String(formData.get("objectives") ?? ""),
    service_line: String(formData.get("service_line") ?? ""),
    status: String(formData.get("status") ?? "pending"),
    assigned_teams: formData.getAll("assigned_teams").map(String).filter(Boolean),
    start_date: String(formData.get("start_date") ?? ""),
    target_end_date: String(formData.get("target_end_date") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      ...parsed.data,
      created_by: profile.id,
    })
    .select("id, code, name")
    .single();

  if (error || !created) {
    if (error?.code === "23505") {
      return {
        success: false,
        error: "A project with this code already exists.",
        fieldErrors: { code: ["This project code is already in use."] },
      };
    }
    return {
      success: false,
      error: error?.message ?? "Failed to create project.",
    };
  }

  await supabase.from("activity_logs").insert({
    project_id: created.id,
    entity_type: "project",
    entity_id: created.id,
    action: "created",
    actor_id: profile.id,
    metadata: { code: created.code, name: created.name },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  redirect(`/projects/${created.id}`);
}

export async function updateProjectAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }
  if (!canManageProjects(profile)) {
    return {
      success: false,
      error: "Only Administrators and Project Managers can update project details.",
    };
  }

  const parsed = updateProjectSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    code: String(formData.get("code") ?? ""),
    name: String(formData.get("name") ?? ""),
    description: String(formData.get("description") ?? ""),
    objectives: String(formData.get("objectives") ?? ""),
    service_line: String(formData.get("service_line") ?? ""),
    status: String(formData.get("status") ?? "pending"),
    assigned_teams: formData.getAll("assigned_teams").map(String).filter(Boolean),
    start_date: String(formData.get("start_date") ?? ""),
    target_end_date: String(formData.get("target_end_date") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { project_id, ...fields } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: updated, error } = await supabase
    .from("projects")
    .update(fields)
    .eq("id", project_id)
    .select("id, code, name, status")
    .single();

  if (error || !updated) {
    if (error?.code === "23505") {
      return {
        success: false,
        error: "Another project already uses this code.",
        fieldErrors: { code: ["This project code is already in use."] },
      };
    }
    return {
      success: false,
      error: error?.message ?? "Failed to update project.",
    };
  }

  await supabase.from("activity_logs").insert({
    project_id: updated.id,
    entity_type: "project",
    entity_id: updated.id,
    action: fields.status === "archived" ? "archived" : "updated",
    actor_id: profile.id,
    metadata: { code: updated.code, name: updated.name, status: updated.status },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath(`/projects/${project_id}`);
  revalidatePath("/analytics");
  revalidatePath("/activity");
  return { success: true };
}

/**
 * Safely deletes a project from active operations by archiving it (status = 'archived').
 * Preserves immutable activity_logs and associated history without destructive CASCADE deletes.
 * Authorized server-side for both Administrators and Project Managers.
 */
export async function deleteProjectAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }
  if (!canArchiveProject(profile)) {
    return {
      success: false,
      error: "Only Administrators and Project Managers can delete projects.",
    };
  }

  const parsed = deleteProjectSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    redirect_to: String(formData.get("redirect_to") ?? "none"),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid project deletion request." };
  }

  const supabase = await createSupabaseServerClient();

  const { data: existing, error: fetchError } = await supabase
    .from("projects")
    .select("id, code, name, status")
    .eq("id", parsed.data.project_id)
    .single();

  if (fetchError || !existing) {
    return { success: false, error: "Project not found or access denied." };
  }

  if (existing.status === "archived") {
    return { success: true };
  }

  const { error } = await supabase
    .from("projects")
    .update({ status: "archived" })
    .eq("id", existing.id);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("activity_logs").insert({
    project_id: existing.id,
    entity_type: "project",
    entity_id: existing.id,
    action: "archived",
    actor_id: profile.id,
    metadata: {
      code: existing.code,
      name: existing.name,
      previous_status: existing.status,
      reason: "deleted_from_active_portfolio",
    },
  });

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath(`/projects/${existing.id}`);
  revalidatePath("/tasks");
  revalidatePath("/deadlines");
  revalidatePath("/analytics");
  revalidatePath("/activity");

  if (parsed.data.redirect_to === "list") {
    redirect("/projects");
  }

  return { success: true };
}

export async function assignProjectMemberAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = assignMemberSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    user_id: String(formData.get("user_id") ?? ""),
    selected_team: String(formData.get("selected_team") ?? ""),
    is_lead: formData.get("is_lead") === "on" || formData.get("is_lead") === "true",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Select a valid team member to assign.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  // Verify caller membership for Team Leader scope check
  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageProjectTeam(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to manage team assignments on this project.",
    };
  }

  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("full_name, is_active, team")
    .eq("id", parsed.data.user_id)
    .single();

  if (!targetProfile || !targetProfile.is_active) {
    return {
      success: false,
      error: "Only active HIRAIYA personnel can be assigned to a project.",
    };
  }

  if (parsed.data.selected_team && targetProfile.team !== parsed.data.selected_team) {
    return {
      success: false,
      error: "The selected user does not belong to the chosen internship team.",
    };
  }

  const { data: inserted, error } = await supabase
    .from("project_members")
    .insert({
      project_id: parsed.data.project_id,
      user_id: parsed.data.user_id,
      is_lead: parsed.data.is_lead,
      assigned_by: profile.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    if (error?.code === "23505") {
      return { success: false, error: "This team member is already assigned to the project." };
    }
    return { success: false, error: error?.message ?? "Failed to assign team member." };
  }

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "member",
    entity_id: inserted.id,
    action: "assigned",
    actor_id: profile.id,
    metadata: {
      name: targetProfile?.full_name ?? "Team Member",
      is_lead: parsed.data.is_lead,
    },
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${parsed.data.project_id}`);
  return { success: true };
}

export async function removeProjectMemberAction(formData: FormData): Promise<ActionResult> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { success: false, error: "Authentication required." };
  }

  const parsed = removeMemberSchema.safeParse({
    project_id: String(formData.get("project_id") ?? ""),
    user_id: String(formData.get("user_id") ?? ""),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid member removal request." };
  }

  const supabase = await createSupabaseServerClient();

  const { data: callerMembership } = await supabase
    .from("project_members")
    .select("id")
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", profile.id)
    .maybeSingle();

  if (!canManageProjectTeam(profile, Boolean(callerMembership))) {
    return {
      success: false,
      error: "You do not have permission to remove team members from this project.",
    };
  }

  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", parsed.data.user_id)
    .single();

  const { error } = await supabase
    .from("project_members")
    .delete()
    .eq("project_id", parsed.data.project_id)
    .eq("user_id", parsed.data.user_id);

  if (error) {
    return { success: false, error: error.message };
  }

  await supabase.from("activity_logs").insert({
    project_id: parsed.data.project_id,
    entity_type: "member",
    entity_id: parsed.data.user_id,
    action: "removed",
    actor_id: profile.id,
    metadata: { name: targetProfile?.full_name ?? "Team Member" },
  });

  revalidatePath("/projects");
  revalidatePath(`/projects/${parsed.data.project_id}`);
  return { success: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { canManageUsers } from "@/lib/auth/permissions";
import { provisionAuthUserWithProfileSync } from "@/lib/auth/provision-user";
import { getAuthenticatedProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient, getSupabaseSecretKey } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createUserSchema, updateUserAccountSchema } from "@/lib/validations/team";
import type { ActionResult } from "@/types/domain";

export async function createUserAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await getAuthenticatedProfile();
  if (!actor || !canManageUsers(actor)) {
    return {
      success: false,
      error: "Only Administrators can provision new internal HIRAIYA accounts.",
    };
  }

  const parsed = createUserSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    full_name: String(formData.get("full_name") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: String(formData.get("role") ?? "member"),
    department: String(formData.get("department") ?? "general"),
    team: String(formData.get("team") ?? ""),
    job_title: String(formData.get("job_title") ?? ""),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Please fix the highlighted account fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  if (!getSupabaseSecretKey()) {
    return {
      success: false,
      error:
        "Server-side SUPABASE_SECRET_KEY is not configured in .env.local. Configure it to provision accounts.",
    };
  }

  const adminClient = createSupabaseAdminClient();
  const provisioned = await provisionAuthUserWithProfileSync(
    {
      auth: adminClient.auth,
      syncProfile: async (userId, fields) => {
        const { data, error } = await adminClient
          .from("profiles")
          .update(fields)
          .eq("id", userId)
          .select("id, role, department, team, is_active")
          .single();
        return { data, error };
      },
    },
    {
      email: parsed.data.email,
      password: parsed.data.password,
      full_name: parsed.data.full_name,
      role: parsed.data.role,
      department: parsed.data.department,
      team: parsed.data.team,
      job_title: parsed.data.job_title,
    }
  );

  if (!provisioned.success || !provisioned.userId) {
    return {
      success: false,
      error: provisioned.error ?? "Failed to provision account.",
    };
  }

  const supabase = await createSupabaseServerClient();

  await supabase.from("activity_logs").insert({
    project_id: null,
    entity_type: "user",
    entity_id: provisioned.userId,
    action: "created",
    actor_id: actor.id,
    metadata: {
      name: parsed.data.full_name,
      email: parsed.data.email,
      role: parsed.data.role,
      department: parsed.data.department,
      team: parsed.data.team,
    },
  });

  revalidatePath("/");
  revalidatePath("/team");
  revalidatePath("/activity");
  return { success: true };
}

export async function updateUserAccountAction(
  _prevState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await getAuthenticatedProfile();
  if (!actor || !canManageUsers(actor)) {
    return {
      success: false,
      error: "Only Administrators can update user roles or account status.",
    };
  }

  const parsed = updateUserAccountSchema.safeParse({
    user_id: String(formData.get("user_id") ?? ""),
    role: String(formData.get("role") ?? ""),
    department: String(formData.get("department") ?? ""),
    team: String(formData.get("team") ?? ""),
    job_title: String(formData.get("job_title") ?? ""),
    is_active: formData.get("is_active") === "true" || formData.get("is_active") === "on",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid account update values.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  // Prevent an administrator from demoting or deactivating their own account
  if (parsed.data.user_id === actor.id) {
    if (parsed.data.role !== "admin" || !parsed.data.is_active) {
      return {
        success: false,
        error: "You cannot demote or deactivate your own Administrator account.",
      };
    }
  }

  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("profiles")
    .select("full_name, role, team, is_active")
    .eq("id", parsed.data.user_id)
    .single();

  const { error } = await supabase
    .from("profiles")
    .update({
      role: parsed.data.role,
      department: parsed.data.department,
      team: parsed.data.team,
      job_title: parsed.data.job_title,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.user_id);

  if (error) {
    return { success: false, error: error.message };
  }

  // Sync Supabase Auth ban state when server secret key is available so
  // deactivated users' refresh tokens cannot mint new sessions.
  if (
    getSupabaseSecretKey() &&
    existing &&
    existing.is_active !== parsed.data.is_active
  ) {
    const adminClient = createSupabaseAdminClient();
    await adminClient.auth.admin.updateUserById(parsed.data.user_id, {
      ban_duration: parsed.data.is_active ? "none" : "876000h",
    });
  }

  await supabase.from("activity_logs").insert({
    project_id: null,
    entity_type: "user",
    entity_id: parsed.data.user_id,
    action:
      existing && existing.is_active !== parsed.data.is_active
        ? parsed.data.is_active
          ? "activated"
          : "deactivated"
        : "updated",
    actor_id: actor.id,
    metadata: {
      name: existing?.full_name ?? "Team Member",
      role: parsed.data.role,
      is_active: parsed.data.is_active,
    },
  });

  revalidatePath("/team");
  revalidatePath(`/team/${parsed.data.user_id}`);
  revalidatePath("/activity");
  return { success: true };
}

import type { InternshipTeam, UserDepartment, UserRole } from "@/types/domain";

export interface ProvisionUserParams {
  email: string;
  password: string;
  full_name: string;
  role: UserRole;
  department: UserDepartment;
  team?: InternshipTeam | null;
  job_title: string | null;
}

export interface ProvisionUserAdminClient {
  auth: {
    admin: {
      createUser: (params: {
        email: string;
        password: string;
        email_confirm: boolean;
        app_metadata: { role: UserRole; department: UserDepartment; team: InternshipTeam | null };
        user_metadata: { full_name: string };
      }) => Promise<{ data: { user: { id: string } | null }; error: { message: string } | null }>;
      deleteUser: (id: string) => Promise<{ error: { message: string } | null }>;
    };
  };
  syncProfile: (
    userId: string,
    fields: {
      full_name: string;
      role: UserRole;
      department: UserDepartment;
      team: InternshipTeam | null;
      job_title: string | null;
    }
  ) => Promise<{
    data: {
      id: string;
      role: UserRole;
      department: UserDepartment;
      team?: InternshipTeam | null;
      is_active: boolean;
    } | null;
    error: { message: string } | null;
  }>;
}

export interface ProvisionUserResult {
  success: boolean;
  userId?: string;
  rolledBack?: boolean;
  error?: string;
}

/**
 * Provisions a Supabase Auth user via Admin API and explicitly synchronizes + verifies
 * `public.profiles` (role, department, full_name, job_title) to guard against GoTrue
 * firing `trg_auth_users_create_profile` before custom `app_metadata` is written.
 *
 * Automatically rolls back the Auth user if profile synchronization fails or mismatches.
 */
export async function provisionAuthUserWithProfileSync(
  client: ProvisionUserAdminClient,
  input: ProvisionUserParams
): Promise<ProvisionUserResult> {
  const normalizedTeam: InternshipTeam | null = input.team ?? null;

  const { data: createdAuth, error: authError } = await client.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: {
      role: input.role,
      department: input.department,
      team: normalizedTeam,
    },
    user_metadata: {
      full_name: input.full_name,
    },
  });

  if (authError || !createdAuth.user) {
    const msg = authError?.message ?? "Failed to create Supabase Auth user.";
    const isDuplicate = /already\s+(been\s+)?registered|already\s+exists|duplicate/i.test(msg);
    return {
      success: false,
      error: isDuplicate ? "An account with this email address already exists." : msg,
    };
  }

  const userId = createdAuth.user.id;

  const { data: synced, error: syncError } = await client.syncProfile(userId, {
    full_name: input.full_name,
    role: input.role,
    department: input.department,
    team: normalizedTeam,
    job_title: input.job_title,
  });

  const isVerified =
    !syncError &&
    synced !== null &&
    synced.id === userId &&
    synced.role === input.role &&
    synced.department === input.department &&
    (synced.team === undefined ? normalizedTeam === null : synced.team === normalizedTeam) &&
    synced.is_active === true;

  if (!isVerified) {
    const { error: deleteError } = await client.auth.admin.deleteUser(userId);
    console.error("[provisionAuthUserWithProfileSync] Profile sync verification failed", {
      userId,
      rolledBack: !deleteError,
      reason: syncError ? "profile_update_error" : "profile_missing_or_mismatch",
    });

    return {
      success: false,
      rolledBack: !deleteError,
      error: deleteError
        ? "Profile role synchronization failed and automatic rollback could not complete. Contact your Supabase administrator."
        : "Account creation was rolled back because profile role synchronization failed. Please try again.",
    };
  }

  return {
    success: true,
    userId,
  };
}

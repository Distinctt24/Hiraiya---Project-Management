import "server-only";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";
import type { UserRole } from "@/types/domain";

/**
 * Fetches the authenticated user via Supabase `getUser()` (server-verified JWT)
 * and loads their `public.profiles` record. Returns null if unauthenticated or inactive.
 */
export async function getAuthenticatedProfile(): Promise<ProfileRow | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || !profile.is_active) {
    return null;
  }

  return profile;
}

/**
 * Enforces an authenticated, active HIRAIYA profile on Server Components.
 * Redirects to `/login` if missing or deactivated.
 */
export async function requireAuthenticatedProfile(): Promise<ProfileRow> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    redirect("/login");
  }
  return profile;
}

/**
 * Enforces one of the allowed roles on Server Components or Server Actions.
 */
export async function requireRole(allowedRoles: UserRole[]): Promise<ProfileRow> {
  const profile = await requireAuthenticatedProfile();
  if (!allowedRoles.includes(profile.role)) {
    redirect("/?error=forbidden");
  }
  return profile;
}

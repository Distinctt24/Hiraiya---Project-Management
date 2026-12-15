import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseUrl } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

export function getSupabaseSecretKey(): string | undefined {
  const key =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    undefined;

  if (!key || key === "YOUR_ROTATED_SECRET_KEY") {
    return undefined;
  }

  return key;
}

/**
 * Server-only Supabase Admin client using SUPABASE_SECRET_KEY (`sb_secret_`).
 * Restricted strictly to privileged server operations (e.g., Admin user provisioning
 * and Auth ban synchronization). Never import this module in Client Components.
 */
export function createSupabaseAdminClient() {
  const url = getSupabaseUrl();
  const secretKey = getSupabaseSecretKey();

  if (!url || !secretKey) {
    throw new Error(
      "Missing Supabase server secret environment variables. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY."
    );
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

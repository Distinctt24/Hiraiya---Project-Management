import type { Metadata } from "next";
import { HiraiyaLogo } from "@/components/brand/HiraiyaLogo";
import { LoginForm } from "@/components/auth/LoginForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { sanitizeRedirectPath } from "@/lib/auth/permissions";
import { isSupabasePublicConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign In",
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string;
    setup?: string;
    error?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next, "/");
  const setupPending =
    params.setup === "pending" || !isSupabasePublicConfigured();
  const callbackError = params.error === "auth_callback_failed";
  const accountInactive = params.error === "account_inactive";

  return (
    <div className="space-y-6">
      <div className="flex justify-center lg:hidden">
        <HiraiyaLogo variant="wordmark" className="h-7" />
      </div>

      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Team Access
          </p>
          <CardTitle className="text-xl">Sign in to your workspace</CardTitle>
          <CardDescription>
            Authorized internal HIRAIYA personnel only. Accounts are provisioned by Management.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm
            nextPath={nextPath}
            setupPending={setupPending}
            callbackError={callbackError}
            accountInactive={accountInactive}
          />
        </CardContent>
      </Card>

      <p className="text-center text-xs text-text-muted">
        Need access or a password reset? Contact your HIRAIYA Operations Administrator.
      </p>
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { signInAction } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import type { ActionResult } from "@/types/domain";

const INITIAL_STATE: ActionResult = { success: false };

interface LoginFormProps {
  nextPath?: string;
  setupPending?: boolean;
  callbackError?: boolean;
  accountInactive?: boolean;
}

export function LoginForm({
  nextPath = "/",
  setupPending = false,
  callbackError = false,
  accountInactive = false,
}: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(signInAction, INITIAL_STATE);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={nextPath} />

      {setupPending ? (
        <div
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
        >
          <strong className="font-semibold">Local setup notice:</strong> Supabase credentials are
          not configured in <code className="font-mono">.env.local</code> yet. Follow{" "}
          <code className="font-mono">docs/technical/supabase-setup.md</code> to connect your
          Supabase project.
        </div>
      ) : null}

      {accountInactive ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          Your account has been deactivated. Contact your HIRAIYA administrator to restore access.
        </div>
      ) : null}

      {callbackError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          Authentication session could not be verified. Please sign in again.
        </div>
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
        >
          {state.error}
        </div>
      ) : null}

      <Input
        id="email"
        name="email"
        type="email"
        label="Work Email"
        placeholder="name@hiraiya.com"
        autoComplete="email"
        required
        error={state.fieldErrors?.email?.[0]}
      />

      <Input
        id="password"
        name="password"
        type="password"
        label="Password"
        placeholder="Enter your password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password?.[0]}
      />

      <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isPending}>
        {isPending ? "Signing in..." : "Sign in to HIRAIYA"}
      </Button>
    </form>
  );
}

import Link from "next/link";
import { ShieldAlert, X } from "lucide-react";

/**
 * Displays a clear, non-leaky access-denied notice when a user is redirected
 * to `/?error=forbidden` by server-side RBAC guards (`requireRole`).
 * Clearing the banner navigates to `/` to remove the query parameter cleanly.
 */
export function AccessDeniedBanner() {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-[var(--status-overdue-bg)]/70 px-5 py-4 text-sm text-brand-slate shadow-[0_1px_2px_rgba(53,77,92,0.05)]"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/80 text-[var(--status-overdue-fg)]"
        >
          <ShieldAlert className="h-4 w-4" />
        </span>
        <div className="space-y-1">
          <p className="font-semibold text-[var(--status-overdue-fg)]">Access Restricted</p>
          <p className="text-xs leading-relaxed text-text-primary">
            You do not have permission to access the requested page or perform that action. Your
            workspace remains scoped to your authorized role.
          </p>
        </div>
      </div>

      <Link
        href="/"
        aria-label="Dismiss access restricted notice and return to dashboard"
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-surface-card px-2.5 text-xs font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Dismiss</span>
      </Link>
    </div>
  );
}

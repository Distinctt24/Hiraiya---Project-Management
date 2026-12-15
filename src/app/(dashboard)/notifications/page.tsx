import type { Metadata } from "next";
import Link from "next/link";
import { NotificationList } from "@/components/collaboration/NotificationList";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getNotificationsList } from "@/lib/queries/collaboration";

export const metadata: Metadata = {
  title: "Notifications",
};

interface NotificationsPageProps {
  searchParams: Promise<{
    filter?: string;
  }>;
}

export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  await requireAuthenticatedProfile();
  const params = await searchParams;
  const filter = params.filter === "unread" ? "unread" : "all";

  const notifications = await getNotificationsList(filter);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Inbox
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            In-app updates for task assignments, review requests, approvals, and comments.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border-strong bg-surface-card p-1">
          <Link
            href="/notifications?filter=all"
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === "all"
                ? "bg-brand-slate text-white"
                : "text-brand-slate hover:bg-brand-cream-subtle"
            }`}
          >
            All
          </Link>
          <Link
            href="/notifications?filter=unread"
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === "unread"
                ? "bg-brand-slate text-white"
                : "text-brand-slate hover:bg-brand-cream-subtle"
            }`}
          >
            Unread
          </Link>
        </div>
      </div>

      <NotificationList notifications={notifications} />
    </div>
  );
}

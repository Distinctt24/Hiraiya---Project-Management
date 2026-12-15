"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Bell, Check, CheckCheck } from "lucide-react";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/actions/collaboration";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { EnrichedNotification } from "@/lib/queries/collaboration";
import { formatDateTime } from "@/lib/utils/dates";

interface NotificationListProps {
  notifications: EnrichedNotification[];
}

export function NotificationList({ notifications }: NotificationListProps) {
  const [isPending, startTransition] = useTransition();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  function toggleRead(id: string, nextRead: boolean) {
    const fd = new FormData();
    fd.set("notification_id", id);
    fd.set("is_read", String(nextRead));
    startTransition(async () => {
      await markNotificationReadAction(fd);
    });
  }

  function markAllRead() {
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  }

  return (
    <div className="space-y-4">
      {unreadCount > 0 ? (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={markAllRead}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            <span>Mark all as read ({unreadCount})</span>
          </Button>
        </div>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {notifications.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Bell className="h-5 w-5" />}
                title="You're all caught up"
                description="Task assignments, review requests, approvals, and comments will appear here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle/70">
              {notifications.map((item) => {
                const href = item.task_id
                  ? `/tasks/${item.task_id}`
                  : item.project_id
                    ? `/projects/${item.project_id}`
                    : "/";

                return (
                  <li
                    key={item.id}
                    className={`flex items-start justify-between gap-4 px-5 py-4 transition-colors ${
                      item.is_read ? "bg-surface-card" : "bg-brand-orange-soft/35"
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.is_read ? <Badge tone="orange">Unread</Badge> : null}
                        {item.project_code ? (
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-orange">
                            {item.project_code}
                          </span>
                        ) : null}
                        <span className="text-xs text-text-muted">
                          {formatDateTime(item.created_at)}
                        </span>
                      </div>

                      <Link
                        href={href}
                        className="block text-sm font-medium text-brand-slate hover:underline"
                      >
                        {item.message}
                      </Link>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => toggleRead(item.id, !item.is_read)}
                      title={item.is_read ? "Mark as unread" : "Mark as read"}
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span className="text-xs">{item.is_read ? "Unread" : "Read"}</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

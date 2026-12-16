import Link from "next/link";
import { Bell } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { EnrichedNotification } from "@/lib/queries/collaboration";
import { formatDateTime } from "@/lib/utils/dates";

interface PersonalNotificationsCardProps {
  notifications: EnrichedNotification[];
}

export function PersonalNotificationsCard({ notifications }: PersonalNotificationsCardProps) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>Recent Notifications</CardTitle>
          <CardDescription>Task assignments, review updates, and comments for you.</CardDescription>
        </div>
        <div className="flex items-center gap-2.5">
          {unreadCount > 0 ? <Badge tone="orange">{unreadCount} unread</Badge> : null}
          <Link
            href="/notifications"
            className="text-xs font-semibold text-brand-orange hover:underline whitespace-nowrap"
          >
            Notification center
          </Link>
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        {notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-5 w-5" />}
            title="No notifications yet"
            description="You will be notified here when tasks are assigned to you or reviewed by your lead."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {notifications.map((item) => {
              const targetHref = item.task_id
                ? `/tasks/${item.task_id}`
                : item.project_id
                  ? `/projects/${item.project_id}`
                  : "/notifications";

              return (
                <li key={item.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={targetHref}
                      className="text-sm font-medium text-brand-slate hover:underline"
                    >
                      {item.message}
                    </Link>
                    {!item.is_read ? (
                      <span
                        aria-label="Unread notification"
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-orange"
                      />
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    {item.project_code ? (
                      <span className="font-semibold text-brand-orange">{item.project_code}</span>
                    ) : null}
                    <span>{item.actor_name}</span>
                    <span>· {formatDateTime(item.created_at)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

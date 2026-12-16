"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarClock,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  Users,
  X,
} from "lucide-react";
import { HiraiyaLogo } from "@/components/brand/HiraiyaLogo";
import { getNavGroupsForRole, type NavIconKey } from "@/components/layout/nav-items";
import { cn } from "@/lib/utils/cn";
import type { ProfileRow } from "@/types/database";
import { DEPARTMENT_LABELS, formatTeamLabel, USER_ROLE_LABELS } from "@/types/domain";

const ICON_MAP: Record<NavIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  projects: FolderKanban,
  tasks: CheckSquare,
  deadlines: CalendarClock,
  analytics: BarChart3,
  activity: Activity,
  team: Users,
};

interface SidebarProps {
  profile: ProfileRow;
  onNavigate?: () => void;
  showCloseButton?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "H";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({ profile, onNavigate, showCloseButton = false }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary navigation"
      className="flex h-full w-64 flex-col bg-brand-slate text-brand-cream"
    >
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange rounded-md"
        >
          <HiraiyaLogo variant="wordmark-reverse" className="h-5" />
        </Link>
        {showCloseButton ? (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="rounded-md p-1.5 text-brand-cream/80 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {getNavGroupsForRole(profile.role).map((group) => (
          <div key={group.heading} className="space-y-1">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-cream/55">
              {group.heading}
            </p>

            {group.items.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const basePath = item.href.split("?")[0];
              const isActive =
                basePath === "/"
                  ? pathname === "/"
                  : pathname === basePath || pathname.startsWith(`${basePath}/`);

              if (!item.ready) {
                return (
                  <div
                    key={item.href}
                    aria-disabled="true"
                    title={`Scheduled for ${item.phaseHint}`}
                    className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-brand-cream/45 select-none"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.phaseHint ? (
                      <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-brand-cream/50">
                        {item.phaseHint}
                      </span>
                    ) : null}
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-brand-slate-dark text-white"
                      : "text-brand-cream/80 hover:bg-white/8 hover:text-white"
                  )}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-brand-orange"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-brand-orange" : "text-brand-cream/70"
                    )}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Signed-In Profile Summary */}
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-lg bg-brand-slate-dark/60 px-3 py-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-orange/20 text-xs font-bold text-brand-orange"
          >
            {getInitials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{profile.full_name}</p>
            <p className="truncate text-xs text-brand-cream/65">
              {USER_ROLE_LABELS[profile.role]} · {DEPARTMENT_LABELS[profile.department]}
            </p>
            {profile.team ? (
              <p className="truncate text-[11px] font-medium text-brand-orange">
                Team {formatTeamLabel(profile.team)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </aside>
  );
}

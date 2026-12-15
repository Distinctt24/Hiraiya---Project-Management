"use client";

import Link from "next/link";
import { Bell, Menu } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { HiraiyaLogo } from "@/components/brand/HiraiyaLogo";
import { Badge } from "@/components/ui/Badge";
import { canViewAllProjects } from "@/lib/auth/permissions";
import type { ProfileRow } from "@/types/database";
import { USER_ROLE_LABELS } from "@/types/domain";

interface HeaderProps {
  profile: ProfileRow;
  unreadNotificationCount?: number;
  onOpenMobileMenu: () => void;
}

export function Header({
  profile,
  unreadNotificationCount = 0,
  onOpenMobileMenu,
}: HeaderProps) {
  const isOrgScope = canViewAllProjects(profile);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border-subtle bg-surface-card/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-brand-slate transition-colors hover:bg-brand-cream-subtle lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <HiraiyaLogo variant="emblem" className="h-6" />
          <span className="text-sm font-semibold tracking-tight text-brand-slate">HIRAIYA</span>
        </div>

        <div className="hidden items-center gap-2.5 lg:flex">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-text-muted">
            Workspace Scope:
          </span>
          <Badge tone={isOrgScope ? "slate" : "neutral"}>
            {isOrgScope ? "Organization Portfolio" : "Assigned Projects"}
          </Badge>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link
          href="/notifications"
          aria-label={`Notifications${unreadNotificationCount > 0 ? ` (${unreadNotificationCount} unread)` : ""}`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle text-brand-slate transition-colors hover:bg-brand-cream-subtle"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unreadNotificationCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white tabular-nums">
              {unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}
            </span>
          ) : null}
        </Link>
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium leading-tight text-brand-slate">{profile.full_name}</p>
          <p className="text-xs text-text-muted">{USER_ROLE_LABELS[profile.role]}</p>
        </div>
        <div className="hidden h-6 w-px bg-border-subtle sm:block" aria-hidden="true" />
        <SignOutButton variant="outline" size="sm" />
      </div>
    </header>
  );
}

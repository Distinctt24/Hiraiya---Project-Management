import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export interface DashboardQuickAction {
  label: string;
  href: string;
  variant?: "primary" | "outline";
  externalDownload?: boolean;
  icon?: ReactNode;
}

interface DashboardHeroHeaderProps {
  kicker: string;
  title: string;
  subtitle: string;
  actions?: DashboardQuickAction[];
}

export function DashboardHeroHeader({
  kicker,
  title,
  subtitle,
  actions = [],
}: DashboardHeroHeaderProps) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
          {kicker}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 text-sm text-text-muted">{subtitle}</p>
      </div>

      {actions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {actions.map((action) => {
            const baseClass = cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2",
              action.variant === "primary"
                ? "bg-brand-orange text-white shadow-xs hover:bg-brand-orange-hover"
                : "border border-border-strong bg-surface-card text-brand-slate hover:bg-brand-cream-subtle"
            );

            if (action.externalDownload) {
              return (
                <a key={action.href} href={action.href} className={baseClass}>
                  {action.icon}
                  <span>{action.label}</span>
                </a>
              );
            }

            return (
              <Link key={action.href} href={action.href} className={baseClass}>
                {action.icon}
                <span>{action.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

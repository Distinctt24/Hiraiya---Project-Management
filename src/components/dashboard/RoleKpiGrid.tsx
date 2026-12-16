import Link from "next/link";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/Card";

export interface RoleKpiCardItem {
  label: string;
  value: string | number;
  subtext: string;
  icon: ReactNode;
  accentClass: string;
  valueClass?: string;
  href?: string;
}

interface RoleKpiGridProps {
  ariaLabel?: string;
  items: RoleKpiCardItem[];
}

export function RoleKpiGrid({
  ariaLabel = "Key workspace metrics",
  items,
}: RoleKpiGridProps) {
  return (
    <section aria-label={ariaLabel} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const inner = (
          <Card className={item.href ? "transition-colors hover:border-brand-slate/40" : undefined}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-text-muted">
                  {item.label}
                </p>
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.accentClass}`}
                >
                  {item.icon}
                </span>
              </div>
              <p
                className={`mt-3 text-3xl font-bold tracking-tight tabular-nums ${
                  item.valueClass ?? "text-brand-slate"
                }`}
              >
                {item.value}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">{item.subtext}</p>
            </CardContent>
          </Card>
        );

        if (item.href) {
          return (
            <Link
              key={item.label}
              href={item.href}
              className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:ring-offset-2"
            >
              {inner}
            </Link>
          );
        }

        return <div key={item.label}>{inner}</div>;
      })}
    </section>
  );
}

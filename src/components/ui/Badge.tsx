import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone =
  | "neutral"
  | "slate"
  | "orange"
  | "todo"
  | "progress"
  | "review"
  | "completed"
  | "overdue";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-brand-cream text-brand-slate border-border-subtle",
  slate: "bg-brand-slate text-white border-brand-slate",
  orange: "bg-brand-orange-soft text-brand-orange-hover border-brand-orange/30",
  todo: "bg-[var(--status-todo-bg)] text-[var(--status-todo-fg)] border-slate-200",
  progress: "bg-[var(--status-progress-bg)] text-[var(--status-progress-fg)] border-blue-200",
  review: "bg-[var(--status-review-bg)] text-[var(--status-review-fg)] border-amber-200",
  completed: "bg-[var(--status-completed-bg)] text-[var(--status-completed-fg)] border-green-200",
  overdue: "bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)] border-red-200",
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-5 whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    />
  );
}

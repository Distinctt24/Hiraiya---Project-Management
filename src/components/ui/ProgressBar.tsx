import { cn } from "@/lib/utils/cn";

interface ProgressBarProps {
  value: number;
  showLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function ProgressBar({
  value,
  showLabel = true,
  size = "md",
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          "w-full overflow-hidden rounded-full bg-brand-cream",
          size === "sm" ? "h-1.5" : "h-2"
        )}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300",
            clamped === 100 ? "bg-[var(--status-completed-fg)]" : "bg-brand-slate"
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel ? (
        <span className="min-w-[2.5rem] text-right text-xs font-semibold tabular-nums text-brand-slate">
          {clamped}%
        </span>
      ) : null}
    </div>
  );
}

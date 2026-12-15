import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import type { CompletionTrendBucket } from "@/lib/utils/analytics-engine";

interface CompletionTrendCardProps {
  buckets: CompletionTrendBucket[];
}

export function CompletionTrendCard({ buckets }: CompletionTrendCardProps) {
  const maxCount = Math.max(1, ...buckets.map((b) => b.completedCount));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Weekly Task Completion Trend</CardTitle>
        <CardDescription>Tasks marked Completed per calendar week (last 6 weeks).</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-6 items-end gap-3 pt-4" style={{ minHeight: "160px" }}>
          {buckets.map((bucket) => {
            const heightPct = Math.round((bucket.completedCount / maxCount) * 100);
            return (
              <div key={bucket.weekStart} className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold tabular-nums text-brand-slate">
                  {bucket.completedCount}
                </span>
                <div className="flex h-24 w-full items-end justify-center rounded-md bg-brand-cream-subtle px-1.5 pb-1">
                  <div
                    className="w-full max-w-[32px] rounded-t-sm bg-brand-slate transition-[height] duration-300"
                    style={{
                      height: bucket.completedCount > 0 ? `${Math.max(12, heightPct)}%` : "4px",
                      opacity: bucket.completedCount > 0 ? 1 : 0.25,
                    }}
                  />
                </div>
                <span className="text-[11px] tabular-nums text-text-muted">{bucket.label}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";

export interface DistributionSegment {
  label: string;
  count: number;
  barClass: string;
}

interface DistributionBarCardProps {
  title: string;
  description: string;
  segments: DistributionSegment[];
}

export function DistributionBarCard({
  title,
  description,
  segments,
}: DistributionBarCardProps) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3.5">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          return (
            <div key={seg.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-brand-slate">{seg.label}</span>
                <span className="tabular-nums text-text-muted">
                  <strong className="font-semibold text-brand-slate">{seg.count}</strong> ({pct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-brand-cream">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${seg.barClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

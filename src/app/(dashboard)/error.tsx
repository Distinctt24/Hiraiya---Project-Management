"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

interface DashboardErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function DashboardError({ reset }: DashboardErrorProps) {
  return (
    <Card className="mx-auto max-w-lg">
      <CardContent className="flex flex-col items-center py-10 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--status-overdue-bg)] text-[var(--status-overdue-fg)]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-brand-slate">
          Unable to load dashboard data
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-text-muted">
          We could not fetch your workspace records right now. Check your connection and try
          again.
        </p>
        <Button variant="primary" size="md" className="mt-5" onClick={reset}>
          Retry loading
        </Button>
      </CardContent>
    </Card>
  );
}

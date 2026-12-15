import Link from "next/link";
import { ArrowLeft, FileSearch } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";

export default function DashboardNotFound() {
  return (
    <Card className="mx-auto my-12 max-w-lg">
      <CardContent className="flex flex-col items-center py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-brand-cream text-brand-slate">
          <FileSearch className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
          404 / Record Unavailable
        </p>
        <h1 className="mt-1.5 text-xl font-bold tracking-tight text-brand-slate">
          Resource not found
        </h1>
        <p className="mt-2 max-w-sm text-sm text-text-muted">
          This project, task, or profile does not exist or is outside your authorized workspace
          permissions.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-slate px-4 text-sm font-medium text-white transition-colors hover:bg-brand-slate-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return to Dashboard</span>
        </Link>
      </CardContent>
    </Card>
  );
}

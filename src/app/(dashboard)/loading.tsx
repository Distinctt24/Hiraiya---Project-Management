export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="h-3 w-32 animate-pulse rounded bg-border-subtle" />
        <div className="h-8 w-56 animate-pulse rounded bg-border-subtle" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-border-subtle/70" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-32 animate-pulse rounded-xl border border-border-subtle bg-surface-card"
          />
        ))}
      </div>

      <div className="h-72 animate-pulse rounded-xl border border-border-subtle bg-surface-card" />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-border-subtle bg-surface-card" />
        <div className="h-64 animate-pulse rounded-xl border border-border-subtle bg-surface-card" />
      </div>
    </div>
  );
}

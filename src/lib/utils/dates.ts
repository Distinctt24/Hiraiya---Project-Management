const MS_PER_DAY = 86_400_000;

function startOfDayUtc(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isOverdue(
  dueDate: string | null | undefined,
  status: string,
  now: Date = new Date()
): boolean {
  if (status === "completed" || status === "archived") return false;
  const due = parseIsoDate(dueDate);
  if (!due) return false;
  return startOfDayUtc(due) < startOfDayUtc(now);
}

export function isDueSoon(
  dueDate: string | null | undefined,
  status: string,
  windowDays = 7,
  now: Date = new Date()
): boolean {
  if (status === "completed" || status === "archived") return false;
  const due = parseIsoDate(dueDate);
  if (!due) return false;
  const diffDays = Math.floor((startOfDayUtc(due) - startOfDayUtc(now)) / MS_PER_DAY);
  return diffDays >= 0 && diffDays <= windowDays;
}

export function formatShortDate(value: string | null | undefined): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "No date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function formatDateTime(value: string | null | undefined): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

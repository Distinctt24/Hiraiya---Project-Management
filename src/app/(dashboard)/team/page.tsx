import type { Metadata } from "next";
import Link from "next/link";
import { Search, Users } from "lucide-react";
import { CreateUserForm } from "@/components/team/CreateUserForm";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canManageUsers } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getTeamDirectory } from "@/lib/queries/team";
import { DEPARTMENT_LABELS, USER_ROLE_LABELS, type UserRole } from "@/types/domain";

export const metadata: Metadata = {
  title: "Team Directory",
};

interface TeamPageProps {
  searchParams: Promise<{
    role?: string;
    status?: string;
    q?: string;
  }>;
}

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const params = await searchParams;
  const profile = await requireAuthenticatedProfile();
  const isAdminUser = canManageUsers(profile);

  const roleFilter = (params.role as UserRole | "all" | undefined) ?? "all";
  const statusFilter =
    isAdminUser && (params.status === "active" || params.status === "inactive" || params.status === "all")
      ? params.status
      : "active";
  const queryFilter = params.q ?? "";

  const members = await getTeamDirectory({
    role: roleFilter,
    status: statusFilter,
    query: queryFilter,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Personnel &amp; Roles
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Team Directory
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            View internal HIRAIYA personnel, active assignments, and task workload visibility.
          </p>
        </div>

        {isAdminUser ? <CreateUserForm /> : null}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className={isAdminUser ? "sm:col-span-5" : "sm:col-span-7"}>
              <label
                htmlFor="q"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-text-muted" />
                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={queryFilter}
                  placeholder="Name, email, or job title..."
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface-card pl-9 pr-3 text-sm text-text-primary placeholder:text-text-muted/70 focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
                />
              </div>
            </div>

            <div className={isAdminUser ? "sm:col-span-3" : "sm:col-span-4"}>
              <label
                htmlFor="role"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Role
              </label>
              <select
                id="role"
                name="role"
                defaultValue={roleFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Roles</option>
                {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>
                    {USER_ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            {isAdminUser ? (
              <div className="sm:col-span-3">
                <label
                  htmlFor="status"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
                >
                  Account Status
                </label>
                <select
                  id="status"
                  name="status"
                  defaultValue={statusFilter}
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
                >
                  <option value="all">All Accounts</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </select>
              </div>
            ) : null}

            <div className="sm:col-span-1">
              <button
                type="submit"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-brand-slate px-3 text-sm font-medium text-white hover:bg-brand-slate-dark cursor-pointer"
              >
                Filter
              </button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Directory Table */}
      <Card>
        <CardContent className="p-0">
          {members.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No team members match your filter"
                description="Try clearing your search or role filter to view HIRAIYA personnel."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Projects</TableHead>
                  <TableHead>Open Tasks</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <Link
                        href={`/team/${member.id}`}
                        className="group flex flex-col gap-0.5 focus-visible:outline-none"
                      >
                        <span className="font-semibold text-brand-slate group-hover:underline">
                          {member.full_name}
                        </span>
                        <span className="text-xs text-text-muted">
                          {member.job_title ? `${member.job_title} · ` : ""}
                          {member.email}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge tone={member.role === "admin" ? "slate" : "neutral"}>
                        {USER_ROLE_LABELS[member.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-text-secondary">
                      {DEPARTMENT_LABELS[member.department]}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-text-secondary">
                      {member.assigned_project_count}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums">
                      <span className="font-medium text-brand-slate">{member.open_task_count}</span>
                      {member.overdue_task_count > 0 ? (
                        <span className="ml-2 font-medium text-[var(--status-overdue-fg)]">
                          ({member.overdue_task_count} overdue)
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge tone={member.is_active ? "completed" : "overdue"}>
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Search, Shield, Users } from "lucide-react";
import { CreateUserForm } from "@/components/team/CreateUserForm";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/Table";
import { canManageUsers } from "@/lib/auth/permissions";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getTeamDirectory, type TeamDirectoryMember } from "@/lib/queries/team";
import {
  DEPARTMENT_LABELS,
  formatTeamLabel,
  INTERNSHIP_TEAMS,
  isInternshipTeam,
  TEAM_LABELS,
  USER_ROLE_LABELS,
  type InternshipTeam,
  type UserRole,
} from "@/types/domain";

export const metadata: Metadata = {
  title: "Team Directory",
};

interface TeamPageProps {
  searchParams: Promise<{
    role?: string;
    team?: string;
    status?: string;
    q?: string;
  }>;
}

function TeamRosterSection({
  title,
  members,
}: {
  title: string;
  members: TeamDirectoryMember[];
}) {
  const leaders = members.filter((m) => m.role === "team_leader");
  const others = members.filter((m) => m.role !== "team_leader");

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>
            {leaders.length} leader{leaders.length === 1 ? "" : "s"} · {others.length} member
            {others.length === 1 ? "" : "s"}
          </CardDescription>
        </div>
        <Badge tone={members.length > 0 ? "orange" : "neutral"}>{members.length} total</Badge>
      </CardHeader>
      <CardContent className="flex-1 space-y-4 text-xs">
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-brand-slate">
            <Shield className="h-3.5 w-3.5 text-brand-orange" aria-hidden="true" />
            Team Leader{leaders.length === 1 ? "" : "s"}
          </p>
          {leaders.length === 0 ? (
            <p className="rounded-md border border-dashed border-border-subtle px-2.5 py-2 text-text-muted">
              No Team Leader assigned yet.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {leaders.map((leader) => (
                <li
                  key={leader.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border-subtle bg-brand-cream-subtle/60 px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/team/${leader.id}`}
                      className="block truncate font-semibold text-brand-slate hover:underline"
                    >
                      {leader.full_name}
                    </Link>
                    <p className="truncate text-[11px] text-text-muted">
                      {DEPARTMENT_LABELS[leader.department]}
                    </p>
                  </div>
                  <Badge tone={leader.is_active ? "completed" : "overdue"}>
                    {leader.is_active ? "Active" : "Inactive"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-1.5 font-semibold uppercase tracking-wider text-brand-slate">
            Team Members
          </p>
          {others.length === 0 ? (
            <p className="rounded-md border border-dashed border-border-subtle px-2.5 py-2 text-text-muted">
              No members assigned yet.
            </p>
          ) : (
            <ul className="divide-y divide-border-subtle/70">
              {others.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/team/${member.id}`}
                      className="block truncate font-medium text-brand-slate hover:underline"
                    >
                      {member.full_name}
                    </Link>
                    <p className="truncate text-[11px] text-text-muted">
                      {USER_ROLE_LABELS[member.role]} · {DEPARTMENT_LABELS[member.department]}
                    </p>
                  </div>
                  <Badge tone={member.is_active ? "neutral" : "overdue"}>
                    {member.is_active ? `${member.open_task_count} open` : "Inactive"}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default async function TeamPage({ searchParams }: TeamPageProps) {
  const params = await searchParams;
  const profile = await requireAuthenticatedProfile();
  const isAdminUser = canManageUsers(profile);

  const roleFilter = (params.role as UserRole | "all" | undefined) ?? "all";
  const rawTeam = params.team ?? "all";
  const teamFilter: InternshipTeam | "unassigned" | "all" =
    rawTeam === "unassigned" || isInternshipTeam(rawTeam) ? rawTeam : "all";
  const statusFilter =
    isAdminUser && (params.status === "active" || params.status === "inactive" || params.status === "all")
      ? params.status
      : "active";
  const queryFilter = params.q ?? "";

  const members = await getTeamDirectory({
    role: roleFilter,
    team: teamFilter,
    status: statusFilter,
    query: queryFilter,
  });

  const teamsToShow =
    teamFilter === "all"
      ? INTERNSHIP_TEAMS
      : teamFilter === "unassigned"
        ? ([] as readonly InternshipTeam[])
        : [teamFilter];

  const unassignedMembers = members.filter((m) => m.team === null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
            Personnel &amp; Internship Teams
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-slate sm:text-3xl">
            Team Directory
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            View HIRAIYA personnel organized across Kizuna, Kaizen, Hikari, Takumi, and Mirai.
          </p>
        </div>

        {isAdminUser ? <CreateUserForm /> : null}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <form method="GET" className="grid gap-3 sm:grid-cols-12 sm:items-end">
            <div className={isAdminUser ? "sm:col-span-4" : "sm:col-span-5"}>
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

            <div className="sm:col-span-3">
              <label
                htmlFor="team"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
              >
                Internship Team
              </label>
              <select
                id="team"
                name="team"
                defaultValue={teamFilter}
                className="h-10 w-full rounded-lg border border-border-strong bg-surface-card px-3 text-sm text-text-primary focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20"
              >
                <option value="all">All Teams</option>
                {INTERNSHIP_TEAMS.map((t) => (
                  <option key={t} value={t}>
                    {TEAM_LABELS[t]}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>
            </div>

            <div className={isAdminUser ? "sm:col-span-2" : "sm:col-span-3"}>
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
              <div className="sm:col-span-2">
                <label
                  htmlFor="status"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-brand-slate"
                >
                  Status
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

      {/* 5-Team Organization View */}
      {teamsToShow.length > 0 ? (
        <section aria-label="Internship teams organization view" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
            Internship Programme Teams
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {teamsToShow.map((teamKey) => (
              <TeamRosterSection
                key={teamKey}
                title={TEAM_LABELS[teamKey]}
                members={members.filter((m) => m.team === teamKey)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {unassignedMembers.length > 0 && (teamFilter === "all" || teamFilter === "unassigned") ? (
        <section aria-label="Unassigned personnel" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">
            Unassigned to an Internship Team ({unassignedMembers.length})
          </h2>
          <TeamRosterSection title="Unassigned Personnel" members={unassignedMembers} />
        </section>
      ) : null}

      {/* Full Directory Table */}
      <Card>
        <CardHeader>
          <CardTitle>Complete Personnel Directory</CardTitle>
          <CardDescription>
            Click any person to view their assigned projects, tasks, and profile details.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {members.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Users className="h-5 w-5" />}
                title="No team members match your filter"
                description="Try clearing your search, team, or role filter to view HIRAIYA personnel."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Team</TableHead>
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
                      <Badge tone={member.team ? "orange" : "neutral"}>
                        {formatTeamLabel(member.team)}
                      </Badge>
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

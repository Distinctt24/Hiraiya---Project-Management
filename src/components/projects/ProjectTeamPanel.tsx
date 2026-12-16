"use client";

import { useActionState, useState, useTransition } from "react";
import { UserMinus, UserPlus, Users } from "lucide-react";
import { assignProjectMemberAction, removeProjectMemberAction } from "@/actions/projects";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/FormControls";
import type { ProjectMemberWithProfile } from "@/lib/queries/projects";
import type { ProfileRow } from "@/types/database";
import {
  DEPARTMENT_LABELS,
  formatTeamLabel,
  INTERNSHIP_TEAMS,
  TEAM_LABELS,
  USER_ROLE_LABELS,
  type ActionResult,
  type InternshipTeam,
} from "@/types/domain";

interface ProjectTeamPanelProps {
  projectId: string;
  assignedTeams?: InternshipTeam[];
  members: ProjectMemberWithProfile[];
  availableProfiles: Pick<
    ProfileRow,
    "id" | "full_name" | "email" | "role" | "department" | "team" | "job_title"
  >[];
  canManageTeam: boolean;
}

const INITIAL_STATE: ActionResult = { success: false };

export function ProjectTeamPanel({
  projectId,
  assignedTeams = [],
  members,
  availableProfiles,
  canManageTeam,
}: ProjectTeamPanelProps) {
  const [assignState, assignAction, isAssigning] = useActionState(
    assignProjectMemberAction,
    INITIAL_STATE
  );
  const [selectedTeam, setSelectedTeam] = useState<string>(assignedTeams[0] ?? "");
  const [isRemoving, startRemove] = useTransition();

  const filteredProfiles = availableProfiles.filter((p) => {
    if (!selectedTeam) return true;
    if (selectedTeam === "unassigned") return p.team === null;
    return p.team === selectedTeam;
  });

  const leaderOptions = filteredProfiles.filter((p) => p.role === "team_leader");
  const memberOptions = filteredProfiles.filter((p) => p.role !== "team_leader");

  function handleRemove(userId: string) {
    if (!window.confirm("Remove this member from the project?")) {
      return;
    }
    const fd = new FormData();
    fd.set("project_id", projectId);
    fd.set("user_id", userId);
    startRemove(async () => {
      await removeProjectMemberAction(fd);
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Assigned Team</CardTitle>
          <CardDescription>
            Select an internship team to assign Team Leaders and Members to this project.
          </CardDescription>
        </div>
        <Badge tone="neutral">{members.length} assigned</Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {assignedTeams.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Project Teams:
            </span>
            {assignedTeams.map((teamKey) => (
              <Badge key={teamKey} tone="orange">
                {TEAM_LABELS[teamKey]}
              </Badge>
            ))}
          </div>
        ) : null}

        {canManageTeam ? (
          <form
            action={assignAction}
            className="space-y-3 rounded-lg border border-border-subtle bg-brand-cream-subtle/60 p-4"
          >
            <input type="hidden" name="project_id" value={projectId} />
            <input
              type="hidden"
              name="selected_team"
              value={selectedTeam && selectedTeam !== "unassigned" ? selectedTeam : ""}
            />

            {assignState.error ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {assignState.error}
              </p>
            ) : null}

            {availableProfiles.length === 0 ? (
              <p className="text-xs text-text-muted">
                All active HIRAIYA personnel are already assigned to this project.
              </p>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <Select
                      id="project_team_filter"
                      name="team_filter_ui"
                      label="Step 1 · Select Team"
                      value={selectedTeam}
                      onChange={(e) => setSelectedTeam(e.target.value)}
                    >
                      <option value="">All Teams</option>
                      {INTERNSHIP_TEAMS.map((t) => (
                        <option key={t} value={t}>
                          {TEAM_LABELS[t]}
                          {assignedTeams.includes(t) ? " (Assigned)" : ""}
                        </option>
                      ))}
                      <option value="unassigned">Unassigned</option>
                    </Select>
                  </div>

                  <div className="sm:col-span-5">
                    <Select
                      id="assign_user_id"
                      name="user_id"
                      label="Step 2 · Select Personnel"
                      required
                    >
                      <option value="">
                        {filteredProfiles.length === 0
                          ? "No available personnel in this team"
                          : "Select personnel..."}
                      </option>
                      {leaderOptions.length > 0 ? (
                        <optgroup label="Team Leaders">
                          {leaderOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name} ({DEPARTMENT_LABELS[p.department]})
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                      {memberOptions.length > 0 ? (
                        <optgroup label="Team Members & Staff">
                          {memberOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.full_name} ({USER_ROLE_LABELS[p.role]} ·{" "}
                              {formatTeamLabel(p.team)})
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                    </Select>
                  </div>

                  <div className="sm:col-span-3">
                    <Button
                      type="submit"
                      variant="secondary"
                      size="md"
                      className="w-full"
                      disabled={filteredProfiles.length === 0}
                      isLoading={isAssigning}
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Assign</span>
                    </Button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_lead"
                    className="h-4 w-4 rounded border-border-strong accent-brand-orange"
                  />
                  <span>Designate as Project Lead</span>
                </label>
              </>
            )}
          </form>
        ) : null}

        {members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No team members assigned"
            description="Select an internship team above and assign Team Leaders and Members to grant project access."
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-border-subtle/70">
            {members.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-brand-slate">
                      {member.profile.full_name}
                    </p>
                    {member.is_lead ? <Badge tone="orange">Lead</Badge> : null}
                    {member.profile.team ? (
                      <Badge tone="neutral">{TEAM_LABELS[member.profile.team]}</Badge>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-text-muted">
                    {member.profile.job_title ?? USER_ROLE_LABELS[member.profile.role]} ·{" "}
                    {DEPARTMENT_LABELS[member.profile.department]}
                  </p>
                </div>

                {canManageTeam ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isRemoving}
                    onClick={() => handleRemove(member.user_id)}
                    aria-label={`Remove ${member.profile.full_name}`}
                    className="text-text-muted hover:text-red-700"
                  >
                    <UserMinus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

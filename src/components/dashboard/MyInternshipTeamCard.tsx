import Link from "next/link";
import { Shield, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import type { PersonalTeamInfo } from "@/lib/utils/role-dashboard-engine";
import { DEPARTMENT_LABELS, TEAM_LABELS, USER_ROLE_LABELS } from "@/types/domain";

interface MyInternshipTeamCardProps {
  teamInfo: PersonalTeamInfo;
  roleLabel: "leader" | "member";
}

export function MyInternshipTeamCard({ teamInfo, roleLabel }: MyInternshipTeamCardProps) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle>
            {teamInfo.team ? `My Team · ${TEAM_LABELS[teamInfo.team]}` : "My Internship Team"}
          </CardTitle>
          <CardDescription>
            {roleLabel === "leader"
              ? "Your assigned internship team roster and members."
              : "Your assigned internship team, Team Leader, and teammates."}
          </CardDescription>
        </div>
        {teamInfo.team ? (
          <Badge tone="orange">Team {TEAM_LABELS[teamInfo.team]}</Badge>
        ) : (
          <Badge tone="neutral">Unassigned</Badge>
        )}
      </CardHeader>

      <CardContent className="flex-1">
        {!teamInfo.team ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No internship team assigned yet"
            description="An Administrator can assign your profile to Kizuna, Kaizen, Hikari, Takumi, or Mirai."
            className="py-6"
          />
        ) : (
          <div className="space-y-4 text-xs">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold uppercase tracking-wider text-brand-slate">
                <Shield className="h-3.5 w-3.5 text-brand-orange" aria-hidden="true" />
                Team Leader{teamInfo.leaders.length === 1 ? "" : "s"}
              </p>
              {teamInfo.leaders.length === 0 ? (
                <p className="rounded-md border border-dashed border-border-subtle px-3 py-2 text-text-muted">
                  No Team Leader assigned to {TEAM_LABELS[teamInfo.team]} yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {teamInfo.leaders.map((leader) => (
                    <li
                      key={leader.id}
                      className="flex items-center justify-between rounded-md border border-border-subtle bg-brand-cream-subtle/60 px-3 py-2"
                    >
                      <Link
                        href={`/team/${leader.id}`}
                        className="font-semibold text-brand-slate hover:underline"
                      >
                        {leader.full_name}
                      </Link>
                      <span className="text-[11px] text-text-muted">
                        {DEPARTMENT_LABELS[leader.department]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="mb-1.5 font-semibold uppercase tracking-wider text-brand-slate">
                Team Members ({teamInfo.teammates.length})
              </p>
              {teamInfo.teammates.length === 0 ? (
                <p className="rounded-md border border-dashed border-border-subtle px-3 py-2 text-text-muted">
                  No additional members in {TEAM_LABELS[teamInfo.team]} yet.
                </p>
              ) : (
                <ul className="divide-y divide-border-subtle/70">
                  {teamInfo.teammates.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                    >
                      <Link
                        href={`/team/${member.id}`}
                        className="font-medium text-brand-slate hover:underline"
                      >
                        {member.full_name}
                      </Link>
                      <span className="text-[11px] text-text-muted">
                        {USER_ROLE_LABELS[member.role]} · {DEPARTMENT_LABELS[member.department]}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

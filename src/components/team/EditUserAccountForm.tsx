"use client";

import { useActionState } from "react";
import { updateUserAccountAction } from "@/actions/team";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/FormControls";
import type { ProfileRow } from "@/types/database";
import {
  DEPARTMENT_LABELS,
  INTERNSHIP_TEAMS,
  TEAM_LABELS,
  USER_ROLE_LABELS,
  type ActionResult,
  type UserDepartment,
  type UserRole,
} from "@/types/domain";

interface EditUserAccountFormProps {
  member: ProfileRow;
  isSelf: boolean;
}

const INITIAL_STATE: ActionResult = { success: false };

export function EditUserAccountForm({ member, isSelf }: EditUserAccountFormProps) {
  const [state, action, isPending] = useActionState(updateUserAccountAction, INITIAL_STATE);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Role &amp; Account Administration</CardTitle>
        <CardDescription>
          Manage system permissions, department assignment, and account activation status.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          <input type="hidden" name="user_id" value={member.id} />

          {state.error ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
            >
              {state.error}
            </div>
          ) : null}

          {state.success ? (
            <div
              role="status"
              className="rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-medium text-green-800"
            >
              Account settings saved.
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="edit_role"
              name="role"
              label="System Role"
              defaultValue={member.role}
              disabled={isSelf}
            >
              {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABELS[role]}
                </option>
              ))}
            </Select>
            {isSelf ? <input type="hidden" name="role" value={member.role} /> : null}

            <Select
              id="edit_department"
              name="department"
              label="Department"
              defaultValue={member.department}
            >
              {(Object.keys(DEPARTMENT_LABELS) as UserDepartment[]).map((dept) => (
                <option key={dept} value={dept}>
                  {DEPARTMENT_LABELS[dept]}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="edit_team"
              name="team"
              label="Internship Team"
              defaultValue={member.team ?? ""}
              error={state.fieldErrors?.team?.[0]}
            >
              <option value="">Unassigned</option>
              {INTERNSHIP_TEAMS.map((teamKey) => (
                <option key={teamKey} value={teamKey}>
                  {TEAM_LABELS[teamKey]}
                </option>
              ))}
            </Select>

            <Input
              id="edit_job_title"
              name="job_title"
              label="Job Title"
              defaultValue={member.job_title ?? ""}
              placeholder="e.g., Full-Stack Developer"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-brand-cream-subtle/60 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-brand-slate">Account Active</p>
              <p className="text-xs text-text-muted">
                {isSelf
                  ? "Administrators cannot deactivate or demote their own account."
                  : "Deactivated accounts cannot sign in or access workspace records."}
              </p>
            </div>
            <input
              type="checkbox"
              name="is_active"
              defaultChecked={member.is_active}
              disabled={isSelf}
              className="h-4 w-4 rounded border-border-strong accent-brand-orange"
            />
            {isSelf ? <input type="hidden" name="is_active" value="true" /> : null}
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" variant="primary" size="md" isLoading={isPending}>
              {isPending ? "Saving..." : "Save Account Changes"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

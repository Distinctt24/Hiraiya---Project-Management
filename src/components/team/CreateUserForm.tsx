"use client";

import { useActionState, useState } from "react";
import { UserPlus, X } from "lucide-react";
import { createUserAction } from "@/actions/team";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/FormControls";
import {
  DEPARTMENT_LABELS,
  INTERNSHIP_TEAMS,
  TEAM_LABELS,
  USER_ROLE_LABELS,
  type ActionResult,
  type UserDepartment,
  type UserRole,
} from "@/types/domain";

const INITIAL_STATE: ActionResult = { success: false };

export function CreateUserForm() {
  const [open, setOpen] = useState(false);
  const [state, action, isPending] = useActionState(createUserAction, INITIAL_STATE);

  if (!open) {
    return (
      <Button type="button" variant="primary" size="md" onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" aria-hidden="true" />
        <span>Provision Account</span>
      </Button>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Provision Internal Account</CardTitle>
          <CardDescription>
            Creates a Supabase Auth user and HIRAIYA profile with assigned role and department.
          </CardDescription>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4" noValidate>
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
              Account created successfully.
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="new_full_name"
              name="full_name"
              label="Full Name"
              placeholder="Alex Rivera"
              required
              error={state.fieldErrors?.full_name?.[0]}
            />
            <Input
              id="new_email"
              name="email"
              type="email"
              label="Work Email"
              placeholder="alex@hiraiya.com"
              required
              error={state.fieldErrors?.email?.[0]}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select id="new_role" name="role" label="System Role" defaultValue="member">
              {(Object.keys(USER_ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABELS[role]}
                </option>
              ))}
            </Select>

            <Select id="new_department" name="department" label="Department" defaultValue="engineering">
              {(Object.keys(DEPARTMENT_LABELS) as UserDepartment[]).map((dept) => (
                <option key={dept} value={dept}>
                  {DEPARTMENT_LABELS[dept]}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              id="new_team"
              name="team"
              label="Internship Team"
              defaultValue=""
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
              id="new_job_title"
              name="job_title"
              label="Job Title"
              placeholder="Frontend Developer"
              error={state.fieldErrors?.job_title?.[0]}
            />
          </div>

          <Input
            id="new_password"
            name="password"
            type="password"
            label="Temporary Password"
            placeholder="Minimum 10 characters"
            required
            error={state.fieldErrors?.password?.[0]}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" isLoading={isPending}>
              {isPending ? "Creating..." : "Create Account"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

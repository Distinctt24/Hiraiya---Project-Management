"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createProjectAction, updateProjectAction } from "@/actions/projects";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import type { ProjectRow } from "@/types/database";
import {
  INTERNSHIP_TEAMS,
  PROJECT_STATUS_LABELS,
  SERVICE_LINE_LABELS,
  TEAM_LABELS,
  type ActionResult,
  type InternshipTeam,
  type ProjectStatus,
  type ServiceLine,
} from "@/types/domain";

interface ProjectFormProps {
  mode: "create" | "edit";
  project?: ProjectRow;
}

const INITIAL_CREATE: ActionResult<{ id: string }> = { success: false };
const INITIAL_UPDATE: ActionResult = { success: false };

export function ProjectForm({ mode, project }: ProjectFormProps) {
  const [createState, createAction, isCreating] = useActionState(
    createProjectAction,
    INITIAL_CREATE
  );
  const [updateState, updateAction, isUpdating] = useActionState(
    updateProjectAction,
    INITIAL_UPDATE
  );

  const state = mode === "create" ? createState : updateState;
  const action = mode === "create" ? createAction : updateAction;
  const isPending = mode === "create" ? isCreating : isUpdating;

  return (
    <form action={action} className="space-y-5" noValidate>
      {mode === "edit" && project ? (
        <input type="hidden" name="project_id" value={project.id} />
      ) : null}

      {state.error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {state.error}
        </div>
      ) : null}

      {mode === "edit" && state.success ? (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800"
        >
          Project details updated successfully.
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-3">
        <Input
          id="code"
          name="code"
          label="Project Code"
          placeholder="HIR-004"
          defaultValue={project?.code ?? ""}
          required
          hint="Uppercase letters, numbers, hyphens"
          error={state.fieldErrors?.code?.[0]}
        />
        <div className="sm:col-span-2">
          <Input
            id="name"
            name="name"
            label="Project Name"
            placeholder="Client Operations Portal"
            defaultValue={project?.name ?? ""}
            required
            error={state.fieldErrors?.name?.[0]}
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          id="service_line"
          name="service_line"
          label="Service Line"
          defaultValue={project?.service_line ?? "business_software"}
          required
          error={state.fieldErrors?.service_line?.[0]}
        >
          {(Object.keys(SERVICE_LINE_LABELS) as ServiceLine[]).map((key) => (
            <option key={key} value={key}>
              {SERVICE_LINE_LABELS[key]}
            </option>
          ))}
        </Select>

        <Select
          id="status"
          name="status"
          label="Project Status"
          defaultValue={project?.status ?? "pending"}
          required
          error={state.fieldErrors?.status?.[0]}
        >
          {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((key) => (
            <option key={key} value={key}>
              {PROJECT_STATUS_LABELS[key]}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Input
          id="start_date"
          name="start_date"
          type="date"
          label="Start Date"
          defaultValue={project?.start_date ?? ""}
          error={state.fieldErrors?.start_date?.[0]}
        />
        <Input
          id="target_end_date"
          name="target_end_date"
          type="date"
          label="Target Delivery Date"
          defaultValue={project?.target_end_date ?? ""}
          error={state.fieldErrors?.target_end_date?.[0]}
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-slate">
          Assigned Internship Teams (Optional)
        </p>
        <p className="text-xs text-text-muted">
          Select one or more teams responsible for this project. Individual access is still granted
          explicitly through Project Team assignments.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {INTERNSHIP_TEAMS.map((teamKey: InternshipTeam) => {
            const isChecked = project?.assigned_teams?.includes(teamKey) ?? false;
            return (
              <label
                key={teamKey}
                className="flex items-center gap-2 rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-xs font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle cursor-pointer"
              >
                <input
                  type="checkbox"
                  name="assigned_teams"
                  value={teamKey}
                  defaultChecked={isChecked}
                  className="h-4 w-4 rounded border-border-strong accent-brand-orange"
                />
                <span>{TEAM_LABELS[teamKey]}</span>
              </label>
            );
          })}
        </div>
      </div>

      <Textarea
        id="description"
        name="description"
        label="Project Description"
        placeholder="Summarize the scope, client context, and deliverables..."
        rows={3}
        defaultValue={project?.description ?? ""}
        error={state.fieldErrors?.description?.[0]}
      />

      <Textarea
        id="objectives"
        name="objectives"
        label="Key Objectives"
        placeholder="Document measurable business outcomes and delivery goals..."
        rows={3}
        defaultValue={project?.objectives ?? ""}
        error={state.fieldErrors?.objectives?.[0]}
      />

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle pt-5">
        <Link
          href={mode === "edit" && project ? `/projects/${project.id}` : "/projects"}
          className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong bg-surface-card px-4 text-sm font-medium text-brand-slate transition-colors hover:bg-brand-cream-subtle"
        >
          Cancel
        </Link>
        <Button type="submit" variant="primary" isLoading={isPending}>
          {mode === "create"
            ? isPending
              ? "Registering..."
              : "Register Project"
            : isPending
              ? "Saving changes..."
              : "Save Changes"}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useActionState, useState } from "react";
import { createTaskAction, updateTaskAction } from "@/actions/tasks";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import type { MilestoneRow, ProfileRow, TaskRow } from "@/types/database";
import {
  formatTeamLabel,
  INTERNSHIP_TEAMS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TEAM_LABELS,
  USER_ROLE_LABELS,
  type ActionResult,
  type InternshipTeam,
  type TaskPriority,
  type TaskStatus,
} from "@/types/domain";

interface TaskFormProps {
  mode: "create" | "edit";
  projectId: string;
  projectAssignedTeams?: InternshipTeam[];
  task?: TaskRow;
  milestones: Pick<MilestoneRow, "id" | "title" | "sort_order">[];
  assignees: Pick<ProfileRow, "id" | "full_name" | "role" | "department" | "team">[];
  onCancel?: () => void;
}

const INITIAL_CREATE: ActionResult<{ id: string }> = { success: false };
const INITIAL_UPDATE: ActionResult = { success: false };

export function TaskForm({
  mode,
  projectId,
  projectAssignedTeams = [],
  task,
  milestones,
  assignees,
  onCancel,
}: TaskFormProps) {
  const [createState, createAction, isCreating] = useActionState(
    createTaskAction,
    INITIAL_CREATE
  );
  const [updateState, updateAction, isUpdating] = useActionState(
    updateTaskAction,
    INITIAL_UPDATE
  );

  const initialAssignee = task?.assignee_id
    ? assignees.find((a) => a.id === task.assignee_id)
    : undefined;
  const [selectedTeam, setSelectedTeam] = useState<string>(
    initialAssignee?.team ?? projectAssignedTeams[0] ?? ""
  );
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>(task?.assignee_id ?? "");

  const state = mode === "create" ? createState : updateState;
  const action = mode === "create" ? createAction : updateAction;
  const isPending = mode === "create" ? isCreating : isUpdating;

  const teamOptions =
    projectAssignedTeams.length > 0 ? projectAssignedTeams : [...INTERNSHIP_TEAMS];

  const filteredAssignees = assignees.filter((member) => {
    if (!selectedTeam) return true;
    return member.team === selectedTeam;
  });

  const leaderAssignees = filteredAssignees.filter((m) => m.role === "team_leader");
  const memberAssignees = filteredAssignees.filter((m) => m.role !== "team_leader");

  function handleTeamChange(nextTeam: string) {
    setSelectedTeam(nextTeam);
    // Clear selected assignee if they do not belong to the newly chosen team
    if (nextTeam && selectedAssigneeId) {
      const current = assignees.find((a) => a.id === selectedAssigneeId);
      if (!current || current.team !== nextTeam) {
        setSelectedAssigneeId("");
      }
    }
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="project_id" value={projectId} />
      {mode === "edit" && task ? <input type="hidden" name="task_id" value={task.id} /> : null}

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
          {mode === "create" ? "Task created successfully." : "Task updated successfully."}
        </div>
      ) : null}

      <Input
        id={`task_title_${mode}`}
        name="title"
        label="Task Title"
        placeholder="Implement API validation for project registration"
        defaultValue={task?.title ?? ""}
        required
        error={state.fieldErrors?.title?.[0]}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          id={`task_status_${mode}`}
          name="status"
          label="Workflow Stage"
          defaultValue={task?.status ?? "todo"}
          error={state.fieldErrors?.status?.[0]}
        >
          {(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((st) => (
            <option key={st} value={st}>
              {TASK_STATUS_LABELS[st]}
            </option>
          ))}
        </Select>

        <Select
          id={`task_priority_${mode}`}
          name="priority"
          label="Priority"
          defaultValue={task?.priority ?? "medium"}
          error={state.fieldErrors?.priority?.[0]}
        >
          {(Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[]).map((p) => (
            <option key={p} value={p}>
              {TASK_PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>
      </div>

      {/* Step 1: Select Team -> Step 2: Select Personnel */}
      <div className="grid gap-4 rounded-lg border border-border-subtle bg-brand-cream-subtle/50 p-3.5 sm:grid-cols-2">
        <Select
          id={`task_team_${mode}`}
          name="selected_team"
          label="Step 1 · Select Team"
          value={selectedTeam}
          onChange={(e) => handleTeamChange(e.target.value)}
        >
          <option value="">
            {projectAssignedTeams.length > 0 ? "All Project Teams" : "All Teams"}
          </option>
          {teamOptions.map((teamKey) => (
            <option key={teamKey} value={teamKey}>
              {TEAM_LABELS[teamKey]}
            </option>
          ))}
        </Select>

        <Select
          id={`task_assignee_${mode}`}
          name="assignee_id"
          label="Step 2 · Assign Personnel"
          value={selectedAssigneeId}
          onChange={(e) => setSelectedAssigneeId(e.target.value)}
          error={state.fieldErrors?.assignee_id?.[0]}
        >
          <option value="">Unassigned</option>
          {leaderAssignees.length > 0 ? (
            <optgroup label="Team Leaders">
              {leaderAssignees.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({formatTeamLabel(member.team)})
                </option>
              ))}
            </optgroup>
          ) : null}
          {memberAssignees.length > 0 ? (
            <optgroup label="Team Members">
              {memberAssignees.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({USER_ROLE_LABELS[member.role]} ·{" "}
                  {formatTeamLabel(member.team)})
                </option>
              ))}
            </optgroup>
          ) : null}
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          id={`task_milestone_${mode}`}
          name="milestone_id"
          label="Milestone Phase"
          defaultValue={task?.milestone_id ?? ""}
          error={state.fieldErrors?.milestone_id?.[0]}
        >
          <option value="">No milestone</option>
          {milestones.map((ms) => (
            <option key={ms.id} value={ms.id}>
              #{ms.sort_order} · {ms.title}
            </option>
          ))}
        </Select>

        <Input
          id={`task_due_${mode}`}
          name="due_date"
          type="date"
          label="Deadline"
          defaultValue={task?.due_date ?? ""}
          error={state.fieldErrors?.due_date?.[0]}
        />
      </div>

      <Textarea
        id={`task_desc_${mode}`}
        name="description"
        label="Description"
        rows={3}
        placeholder="Specify deliverables, acceptance criteria, or handoff notes..."
        defaultValue={task?.description ?? ""}
        error={state.fieldErrors?.description?.[0]}
      />

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onCancel ? (
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" variant="primary" size="sm" isLoading={isPending}>
          {mode === "create"
            ? isPending
              ? "Creating..."
              : "Assign & Create Task"
            : isPending
              ? "Saving..."
              : "Save Task"}
        </Button>
      </div>
    </form>
  );
}

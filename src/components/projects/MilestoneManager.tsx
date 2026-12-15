"use client";

import { useActionState, useState, useTransition } from "react";
import { Flag, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createMilestoneAction,
  deleteMilestoneAction,
  updateMilestoneAction,
} from "@/actions/milestones";
import { MilestoneStatusBadge } from "@/components/projects/StatusBadges";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select, Textarea } from "@/components/ui/FormControls";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { MilestoneWithCounts } from "@/lib/queries/projects";
import { formatShortDate } from "@/lib/utils/dates";
import type { ActionResult } from "@/types/domain";

interface MilestoneManagerProps {
  projectId: string;
  milestones: MilestoneWithCounts[];
  canManageMilestones: boolean;
}

const INITIAL_STATE: ActionResult = { success: false };

export function MilestoneManager({
  projectId,
  milestones,
  canManageMilestones,
}: MilestoneManagerProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createState, createAction, isCreating] = useActionState(
    createMilestoneAction,
    INITIAL_STATE
  );
  const [updateState, updateAction, isUpdating] = useActionState(
    updateMilestoneAction,
    INITIAL_STATE
  );
  const [isDeleting, startDelete] = useTransition();

  function handleDelete(milestoneId: string) {
    if (!window.confirm("Delete this milestone? Linked tasks will remain on the project.")) {
      return;
    }
    const fd = new FormData();
    fd.set("milestone_id", milestoneId);
    fd.set("project_id", projectId);
    startDelete(async () => {
      await deleteMilestoneAction(fd);
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Delivery Milestones</CardTitle>
          <CardDescription>
            Project phases with automatic progress calculated from linked tasks.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{milestones.length} phases</Badge>
          {canManageMilestones ? (
            <Button
              type="button"
              variant={showCreate ? "outline" : "secondary"}
              size="sm"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showCreate ? "Close" : "Add Milestone"}</span>
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {canManageMilestones && showCreate ? (
          <form
            action={createAction}
            className="space-y-4 rounded-lg border border-border-subtle bg-brand-cream-subtle/60 p-4"
          >
            <input type="hidden" name="project_id" value={projectId} />
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-orange">
              New Delivery Phase
            </p>

            {createState.error ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {createState.error}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <Input
                  id="ms_title"
                  name="title"
                  label="Milestone Title"
                  placeholder="Phase 1: Discovery & Architecture"
                  required
                  error={createState.fieldErrors?.title?.[0]}
                />
              </div>
              <div className="sm:col-span-4">
                <Input
                  id="ms_due_date"
                  name="due_date"
                  type="date"
                  label="Target Date"
                  error={createState.fieldErrors?.due_date?.[0]}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  id="ms_sort_order"
                  name="sort_order"
                  type="number"
                  min={0}
                  label="Order"
                  defaultValue={milestones.length + 1}
                  error={createState.fieldErrors?.sort_order?.[0]}
                />
              </div>
            </div>

            <Textarea
              id="ms_description"
              name="description"
              label="Description"
              rows={2}
              placeholder="Outline expected deliverables for this phase..."
            />

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isCreating}>
                {isCreating ? "Adding..." : "Create Milestone"}
              </Button>
            </div>
          </form>
        ) : null}

        {milestones.length === 0 ? (
          <EmptyState
            icon={<Flag className="h-5 w-5" />}
            title="No milestones defined yet"
            description="Break this project into ordered delivery phases to track progress and target dates."
            className="py-8"
          />
        ) : (
          <div className="space-y-3">
            {milestones.map((ms) => {
              const isEditing = editingId === ms.id;

              if (isEditing && canManageMilestones) {
                return (
                  <form
                    key={ms.id}
                    action={updateAction}
                    className="space-y-4 rounded-lg border border-brand-slate/30 bg-brand-cream-subtle/80 p-4"
                  >
                    <input type="hidden" name="milestone_id" value={ms.id} />
                    <input type="hidden" name="project_id" value={projectId} />

                    {updateState.error ? (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {updateState.error}
                      </p>
                    ) : null}

                    <div className="grid gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-5">
                        <Input
                          id={`edit_title_${ms.id}`}
                          name="title"
                          label="Title"
                          defaultValue={ms.title}
                          required
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          id={`edit_status_${ms.id}`}
                          name="status"
                          label="Status"
                          defaultValue={ms.status}
                        >
                          <option value="not_started">Not Started</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </Select>
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          id={`edit_due_${ms.id}`}
                          name="due_date"
                          type="date"
                          label="Target Date"
                          defaultValue={ms.due_date ?? ""}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          id={`edit_order_${ms.id}`}
                          name="sort_order"
                          type="number"
                          min={0}
                          label="Order"
                          defaultValue={ms.sort_order}
                        />
                      </div>
                    </div>

                    <Textarea
                      id={`edit_desc_${ms.id}`}
                      name="description"
                      label="Description"
                      rows={2}
                      defaultValue={ms.description ?? ""}
                    />

                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" variant="primary" size="sm" isLoading={isUpdating}>
                        Save Milestone
                      </Button>
                    </div>
                  </form>
                );
              }

              return (
                <div
                  key={ms.id}
                  className="rounded-lg border border-border-subtle bg-surface-card p-4 transition-colors hover:border-border-strong"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold tabular-nums text-brand-orange">
                          #{ms.sort_order}
                        </span>
                        <h3 className="text-sm font-semibold text-brand-slate">{ms.title}</h3>
                        <MilestoneStatusBadge status={ms.status} />
                      </div>
                      {ms.description ? (
                        <p className="text-xs leading-relaxed text-text-secondary">
                          {ms.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs tabular-nums text-text-muted">
                        Due: {formatShortDate(ms.due_date)}
                      </span>
                      {canManageMilestones ? (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingId(ms.id)}
                            aria-label={`Edit ${ms.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => handleDelete(ms.id)}
                            aria-label={`Delete ${ms.title}`}
                            className="text-text-muted hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex-1">
                      <ProgressBar value={ms.progress_percentage} size="sm" />
                    </div>
                    <span className="text-xs tabular-nums text-text-muted whitespace-nowrap">
                      {ms.completed_tasks}/{ms.total_tasks} tasks completed
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Clock, Play, RotateCcw, Send } from "lucide-react";
import { updateTaskStatusAction } from "@/actions/tasks";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { TASK_STATUS_LABELS, type TaskStatus } from "@/types/domain";

interface TaskProgressPanelProps {
  taskId: string;
  currentStatus: TaskStatus;
  canUpdateStatus: boolean;
  canApproveCompletion: boolean;
  isAssignee: boolean;
}

const STAGES: { status: TaskStatus; label: string }[] = [
  { status: "todo", label: "To Do" },
  { status: "in_progress", label: "In Progress" },
  { status: "review", label: "In Review" },
  { status: "completed", label: "Completed" },
];

export function TaskProgressPanel({
  taskId,
  currentStatus,
  canUpdateStatus,
  canApproveCompletion,
  isAssignee,
}: TaskProgressPanelProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const currentIdx = STAGES.findIndex((s) => s.status === currentStatus);

  function transitionTo(nextStatus: TaskStatus) {
    setFeedback(null);
    const fd = new FormData();
    fd.set("task_id", taskId);
    fd.set("status", nextStatus);
    startTransition(async () => {
      const res = await updateTaskStatusAction(fd);
      if (!res.success) {
        setFeedback({
          type: "error",
          message: res.error ?? "Unable to update task status.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message: `Task status updated to ${TASK_STATUS_LABELS[nextStatus]}.`,
      });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Task Progress &amp; Workflow</CardTitle>
        <CardDescription>
          {canApproveCompletion
            ? "Move this task through execution stages or approve submitted work as Completed."
            : canUpdateStatus
              ? "Update your progress and submit completed work for Team Leader or Project Manager review."
              : "Read-only workflow view. Only the assigned member or authorized project leads can update this task."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* 4-Stage Visual Stepper */}
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Task lifecycle stages">
          {STAGES.map((stage, idx) => {
            const isCurrent = stage.status === currentStatus;
            const isDone = idx < currentIdx || currentStatus === "completed";
            return (
              <li
                key={stage.status}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? "border-brand-orange bg-brand-orange-soft/60 text-brand-slate"
                    : isDone
                      ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                      : "border-border-subtle bg-brand-cream-subtle/50 text-text-muted"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isCurrent
                      ? "bg-brand-orange text-white"
                      : isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-border-subtle text-text-muted"
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="truncate">{stage.label}</span>
              </li>
            );
          })}
        </ol>

        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {feedback.message}
          </div>
        ) : null}

        {/* Role-Aware Next Action Controls */}
        {canUpdateStatus ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-brand-cream-subtle/50 p-4">
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold text-brand-slate">
                Current stage: {TASK_STATUS_LABELS[currentStatus]}
              </p>
              <p className="text-text-muted">
                {currentStatus === "todo"
                  ? "Ready to begin execution."
                  : currentStatus === "in_progress"
                    ? "Work is underway. Submit for review once ready."
                    : currentStatus === "review"
                      ? canApproveCompletion
                        ? "Submitted for review. Approve to mark Completed or return for revision."
                        : "Awaiting review and completion approval from your Team Leader or Project Manager."
                      : canApproveCompletion
                        ? "Approved and counted toward overall project completion."
                        : "Approved and completed."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentStatus === "todo" ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={isPending}
                  onClick={() => transitionTo("in_progress")}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Start Work</span>
                </Button>
              ) : null}

              {currentStatus === "in_progress" ? (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isPending}
                    onClick={() => transitionTo("review")}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Submit for Review</span>
                  </Button>
                  {canApproveCompletion ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => transitionTo("completed")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      <span>Approve &amp; Complete</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => transitionTo("todo")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Move to To Do</span>
                    </Button>
                  )}
                </>
              ) : null}

              {currentStatus === "review" ? (
                canApproveCompletion ? (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={isPending}
                      onClick={() => transitionTo("completed")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve &amp; Complete</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => transitionTo("in_progress")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Return for Revision</span>
                    </Button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Awaiting Approval
                    </span>
                    {isAssignee ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => transitionTo("in_progress")}
                      >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Resume Work</span>
                      </Button>
                    ) : null}
                  </div>
                )
              ) : null}

              {currentStatus === "completed" && canApproveCompletion ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => transitionTo("in_progress")}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reopen Task</span>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

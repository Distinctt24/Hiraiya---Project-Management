"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateTaskStatusAction } from "@/actions/tasks";
import { TaskStatusBadge } from "@/components/tasks/TaskBadges";
import { TASK_STATUS_LABELS, type TaskStatus } from "@/types/domain";

interface TaskStatusSelectProps {
  taskId: string;
  currentStatus: TaskStatus;
  canUpdateStatus: boolean;
  canApproveCompletion: boolean;
}

const ALL_STATUSES: TaskStatus[] = ["todo", "in_progress", "review", "completed"];

export function TaskStatusSelect({
  taskId,
  currentStatus,
  canUpdateStatus,
  canApproveCompletion,
}: TaskStatusSelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [savedStatus, setSavedStatus] = useState<TaskStatus | null>(null);

  // If user cannot update this task's status (or it is already completed and they cannot reopen)
  if (!canUpdateStatus || (currentStatus === "completed" && !canApproveCompletion)) {
    return <TaskStatusBadge status={currentStatus} />;
  }

  function handleChange(nextStatus: TaskStatus) {
    if (nextStatus === currentStatus) return;
    setError(null);
    setSavedStatus(null);
    const fd = new FormData();
    fd.set("task_id", taskId);
    fd.set("status", nextStatus);
    startTransition(async () => {
      const res = await updateTaskStatusAction(fd);
      if (!res.success && res.error) {
        setError(res.error);
        return;
      }
      setSavedStatus(nextStatus);
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div className="inline-flex items-center gap-2">
        <select
          aria-label="Update task status"
          value={currentStatus}
          disabled={isPending}
          onChange={(e) => handleChange(e.target.value as TaskStatus)}
          className="h-8 rounded-md border border-border-strong bg-surface-card px-2 text-xs font-medium text-brand-slate transition-colors focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20 disabled:opacity-60 cursor-pointer"
        >
          {ALL_STATUSES.map((st) => {
            const disabledOption = st === "completed" && !canApproveCompletion;
            return (
              <option key={st} value={st} disabled={disabledOption}>
                {TASK_STATUS_LABELS[st]}
                {disabledOption ? " (Lead/PM approval)" : ""}
              </option>
            );
          })}
        </select>
        {isPending ? (
          <span className="text-[11px] text-text-muted">Saving...</span>
        ) : savedStatus ? (
          <span role="status" className="text-[11px] font-medium text-emerald-700">
            Updated
          </span>
        ) : null}
      </div>
      {error ? (
        <span role="alert" className="text-[11px] font-medium text-red-700">
          {error}
        </span>
      ) : null}
    </div>
  );
}

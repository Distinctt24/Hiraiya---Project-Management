"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { deleteProjectAction } from "@/actions/projects";
import { Button } from "@/components/ui/Button";

interface DeleteProjectButtonProps {
  projectId: string;
  projectCode: string;
  projectName: string;
  redirectTo?: "list" | "none";
  variant?: "icon" | "button";
}

export function DeleteProjectButton({
  projectId,
  projectCode,
  projectName,
  redirectTo = "none",
  variant = "button",
}: DeleteProjectButtonProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirmDelete() {
    setError(null);
    const fd = new FormData();
    fd.set("project_id", projectId);
    fd.set("redirect_to", redirectTo);
    startTransition(async () => {
      const res = await deleteProjectAction(fd);
      if (res && !res.success) {
        setError(res.error ?? "Failed to delete project.");
        return;
      }
      setOpen(false);
    });
  }

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          aria-label={`Delete project ${projectCode} ${projectName}`}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-red-200 bg-red-50/70 px-2.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      ) : (
        <Button
          type="button"
          variant="danger"
          size="md"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Delete Project</span>
        </Button>
      )}

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={`delete-project-title-${projectId}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-slate-dark/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border-subtle bg-surface-card p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-700">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id={`delete-project-title-${projectId}`}
                    className="text-base font-bold text-brand-slate"
                  >
                    Delete Project?
                  </h2>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-orange">
                    {projectCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isPending}
                aria-label="Close confirmation dialog"
                className="rounded-md p-1 text-text-muted hover:bg-brand-cream-subtle hover:text-brand-slate cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm text-text-secondary">
              <p>
                You are about to remove{" "}
                <strong className="font-semibold text-brand-slate">
                  {projectCode} · {projectName}
                </strong>{" "}
                from active HIRAIYA project listings, dashboards, and active task views.
              </p>
              <p className="rounded-lg border border-border-subtle bg-brand-cream-subtle/60 px-3 py-2 text-xs text-text-muted">
                Historical audit activity records are safely preserved (soft-archived) and will not
                be destroyed.
              </p>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
              >
                {error}
              </div>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                isLoading={isPending}
                onClick={handleConfirmDelete}
              >
                {isPending ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

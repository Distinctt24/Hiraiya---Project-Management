"use client";

import { useActionState, useState, useTransition } from "react";
import { MessageSquare, Pencil, Trash2 } from "lucide-react";
import {
  createCommentAction,
  deleteCommentAction,
  updateCommentAction,
} from "@/actions/collaboration";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Textarea } from "@/components/ui/FormControls";
import type { EnrichedComment } from "@/lib/queries/collaboration";
import { formatDateTime } from "@/lib/utils/dates";
import { USER_ROLE_LABELS, type ActionResult } from "@/types/domain";

interface TaskCommentsSectionProps {
  taskId: string;
  currentUserId: string;
  isCurrentUserAdmin: boolean;
  comments: EnrichedComment[];
}

const INITIAL_STATE: ActionResult = { success: false };

export function TaskCommentsSection({
  taskId,
  currentUserId,
  isCurrentUserAdmin,
  comments,
}: TaskCommentsSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createState, createAction, isPosting] = useActionState(createCommentAction, INITIAL_STATE);
  const [updateState, updateAction, isUpdating] = useActionState(updateCommentAction, INITIAL_STATE);
  const [isDeleting, startDelete] = useTransition();

  function handleDelete(commentId: string) {
    if (!window.confirm("Delete this comment?")) {
      return;
    }
    const fd = new FormData();
    fd.set("comment_id", commentId);
    fd.set("task_id", taskId);
    startDelete(async () => {
      await deleteCommentAction(fd);
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Comments &amp; Handoff Notes</CardTitle>
          <CardDescription>
            Collaborate on deliverable updates and review feedback.
          </CardDescription>
        </div>
        <Badge tone="neutral">{comments.length}</Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {comments.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-5 w-5" />}
            title="No comments yet"
            description="Post progress notes, review questions, or asset handoff details below."
            className="py-7"
          />
        ) : (
          <ul className="space-y-3">
            {comments.map((comment) => {
              const isAuthor = comment.author_id === currentUserId;
              const canDelete = isAuthor || isCurrentUserAdmin;
              const isEditing = editingId === comment.id;

              return (
                <li
                  key={comment.id}
                  className="rounded-lg border border-border-subtle bg-brand-cream-subtle/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-brand-slate">
                        {comment.author_name}
                      </span>
                      <span className="text-[11px] text-text-muted">
                        {USER_ROLE_LABELS[comment.author_role]} · {formatDateTime(comment.created_at)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {isAuthor && !isEditing ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(comment.id)}
                          aria-label="Edit comment"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isDeleting}
                          onClick={() => handleDelete(comment.id)}
                          aria-label="Delete comment"
                          className="text-text-muted hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {isEditing ? (
                    <form
                      action={async (fd) => {
                        await updateAction(fd);
                        setEditingId(null);
                      }}
                      className="mt-2.5 space-y-2.5"
                    >
                      <input type="hidden" name="comment_id" value={comment.id} />
                      <input type="hidden" name="task_id" value={taskId} />
                      {updateState.error ? (
                        <p className="text-xs font-medium text-red-700">{updateState.error}</p>
                      ) : null}
                      <Textarea
                        name="body"
                        rows={2}
                        defaultValue={comment.body}
                        required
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
                          Save
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
                      {comment.body}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {/* New Comment Form */}
        <form action={createAction} className="space-y-3 border-t border-border-subtle pt-4">
          <input type="hidden" name="task_id" value={taskId} />
          {createState.error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {createState.error}
            </p>
          ) : null}
          <Textarea
            id="new_comment_body"
            name="body"
            label="Add a Comment"
            rows={3}
            placeholder="Share a status update, handoff link, or review feedback..."
            required
            error={createState.fieldErrors?.body?.[0]}
          />
          <div className="flex justify-end">
            <Button type="submit" variant="secondary" size="sm" isLoading={isPosting}>
              {isPosting ? "Posting..." : "Post Comment"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

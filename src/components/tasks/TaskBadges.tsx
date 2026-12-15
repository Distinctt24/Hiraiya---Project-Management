import { Badge, type BadgeTone } from "@/components/ui/Badge";
import {
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  type TaskPriority,
  type TaskStatus,
} from "@/types/domain";

const STATUS_TONE: Record<TaskStatus, BadgeTone> = {
  todo: "todo",
  in_progress: "progress",
  review: "review",
  completed: "completed",
};

const PRIORITY_TONE: Record<TaskPriority, BadgeTone> = {
  low: "neutral",
  medium: "todo",
  high: "review",
  urgent: "overdue",
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{TASK_STATUS_LABELS[status]}</Badge>;
}

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  return <Badge tone={PRIORITY_TONE[priority]}>{TASK_PRIORITY_LABELS[priority]}</Badge>;
}

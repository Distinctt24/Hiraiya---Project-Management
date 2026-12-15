import { Badge, type BadgeTone } from "@/components/ui/Badge";
import {
  PROJECT_STATUS_LABELS,
  type MilestoneStatus,
  type ProjectStatus,
} from "@/types/domain";

const PROJECT_TONE: Record<ProjectStatus, BadgeTone> = {
  pending: "todo",
  ongoing: "progress",
  on_hold: "review",
  completed: "completed",
  archived: "neutral",
};

const MILESTONE_TONE: Record<MilestoneStatus, BadgeTone> = {
  not_started: "todo",
  in_progress: "progress",
  completed: "completed",
};

const MILESTONE_LABELS: Record<MilestoneStatus, string> = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return <Badge tone={PROJECT_TONE[status]}>{PROJECT_STATUS_LABELS[status]}</Badge>;
}

export function MilestoneStatusBadge({ status }: { status: MilestoneStatus }) {
  return <Badge tone={MILESTONE_TONE[status]}>{MILESTONE_LABELS[status]}</Badge>;
}

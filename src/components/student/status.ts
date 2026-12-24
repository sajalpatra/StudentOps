// How each status is shown.

import type { BadgeTone } from "@/components/ui/badge";
import type { AttendanceStatus, TaskStatus } from "./types";

export const TASK_STATUS: Record<
  TaskStatus,
  { label: string; tone: BadgeTone }
> = {
  TODO: { label: "To do", tone: "amber" },
  IN_PROGRESS: { label: "In progress", tone: "sky" },
  COMPLETED: { label: "Completed", tone: "green" },
};

export const ATTENDANCE_STATUS: Record<
  AttendanceStatus,
  { label: string; tone: BadgeTone }
> = {
  PRESENT: { label: "Present", tone: "green" },
  ABSENT: { label: "Absent", tone: "red" },
  LATE: { label: "Late", tone: "amber" },
};

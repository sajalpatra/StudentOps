"use client";

import type {
  AssignmentProgress,
  TaskStatus,
} from "@/components/teacher/types";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";

const STATUS: Record<TaskStatus, { label: string; tone: BadgeTone }> = {
  TODO: { label: "Not started", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "amber" },
  COMPLETED: { label: "Completed", tone: "green" },
};

export default function AssignmentProgressList({
  assignmentId,
}: {
  assignmentId: string;
}) {
  const { data, error, loading, reload } = useApi<AssignmentProgress>(
    `/api/teacher/assignments/${assignmentId}`,
  );

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !data) return <Spinner />;

  if (data.students.length === 0) {
    return <EmptyState title="No students enrolled" />;
  }

  return (
    <ul className="divide-y divide-slate-100">
      {data.students.map((student) => (
        <li
          key={student.id}
          className="flex items-center justify-between gap-3 py-2.5"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-800">
              {student.name}
            </p>
            <p className="text-xs text-slate-500">
              {student.rollNumber}
              {student.completedAt &&
                `, finished ${formatDateTime(student.completedAt)}`}
            </p>
          </div>
          <Badge tone={STATUS[student.status].tone}>
            {STATUS[student.status].label}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

"use client";

import type { HistoryEntry, Status } from "@/components/teacher/types";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";

const LABELS: Record<Status, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
};

export default function AttendanceHistory({
  sessionId,
}: {
  sessionId: string;
}) {
  const { data, error, loading, reload } = useApi<{ history: HistoryEntry[] }>(
    `/api/teacher/attendance/sessions/${sessionId}/history`,
  );

  return (
    <div className="mt-5 border-t border-slate-200 pt-4">
      <h3 className="text-sm font-semibold text-slate-900">Change history</h3>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && data.history.length === 0 && (
        <EmptyState title="No changes recorded" />
      )}

      {data && data.history.length > 0 && (
        <ul className="mt-2 max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {data.history.map((entry) => (
            <li key={entry.id} className="py-2 text-sm">
              <p className="text-slate-800">
                <span className="font-semibold">{entry.studentName}</span> (
                {entry.rollNumber}):{" "}
                {entry.oldStatus
                  ? `${LABELS[entry.oldStatus]} changed to ${LABELS[entry.newStatus]}`
                  : `marked ${LABELS[entry.newStatus]}`}
              </p>
              <p className="text-xs text-slate-500">
                {formatDateTime(entry.changedAt)} by{" "}
                {entry.changedBy ?? "unknown"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

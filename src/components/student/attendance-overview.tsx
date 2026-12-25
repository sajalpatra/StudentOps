import { Card } from "@/components/ui/card";
import { ProgressFill } from "@/components/ui/motion";
import { EmptyState } from "@/components/ui/states";
import { ATTENDANCE_TARGET } from "@/lib/attendance";
import { subjectColors } from "./subject-colors";
import type { SubjectAttendance } from "./types";

export function classesText(count: number) {
  return `${count} ${count === 1 ? "class" : "classes"}`;
}

/** One progress bar per subject, with what it takes to get back to target. */
export default function AttendanceOverview({
  subjects,
  actions,
  className,
}: {
  subjects: SubjectAttendance[];
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      title="Attendance by subject"
      subtitle={`Aim for at least ${ATTENDANCE_TARGET}% in every subject. Late does not count as present.`}
      actions={actions}
      className={className}
    >
      {subjects.length === 0 ? (
        <EmptyState
          title="No subjects enrolled yet"
          message="Attendance appears here once you are enrolled and classes are recorded."
        />
      ) : (
        <ul className="space-y-6">
          {subjects.map((subject, index) => {
            const below = subject.classesNeeded > 0;

            return (
              <li key={subject.id}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-800">
                      {subject.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {subject.code} · {subject.present}/{subject.total} present
                      {subject.late > 0 && ` · ${subject.late} late`}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold ${below ? "text-rose-600" : "text-slate-700"}`}
                  >
                    {subject.total === 0
                      ? "No classes yet"
                      : `${subject.percentage}%`}
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                >
                  <ProgressFill
                    className={`h-full rounded-full ${below ? "bg-rose-500" : subjectColors[index % subjectColors.length]}`}
                    percent={subject.percentage}
                  />
                </div>
                {below && (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    Below {ATTENDANCE_TARGET}%: attend the next{" "}
                    {classesText(subject.classesNeeded)} without a miss to reach
                    it.
                    {/* The shown number is rounded, the target check is not. */}
                    {subject.percentage >= ATTENDANCE_TARGET &&
                      ` (${subject.percentage}% is a rounded figure.)`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

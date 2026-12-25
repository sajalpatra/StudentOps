import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { subjectColors } from "./subject-colors";
import type { SubjectAttendance } from "./types";

export default function SubjectList({
  subjects,
}: {
  subjects: SubjectAttendance[];
}) {
  return (
    <Card title="Your subjects">
      {subjects.length === 0 ? (
        <EmptyState
          title="No subjects yet"
          message="Join a course with the code from your teacher."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((subject, index) => (
            <li
              key={subject.id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
            >
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white ${subjectColors[index % subjectColors.length]}`}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-slate-800">
                  {subject.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {subject.code} · {subject.credits} credits
                  {subject.teacherName && ` · ${subject.teacherName}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

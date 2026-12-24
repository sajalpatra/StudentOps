"use client";

import { useEffect, useState } from "react";
import AttendanceHistory from "@/components/teacher/attendance-history";
import type { Roster, Status } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";

const OPTIONS: { value: Status; label: string; checked: string }[] = [
  {
    value: "PRESENT",
    label: "Present",
    checked: "has-checked:bg-emerald-700 has-checked:text-white",
  },
  {
    value: "ABSENT",
    label: "Absent",
    checked: "has-checked:bg-rose-600 has-checked:text-white",
  },
  {
    value: "LATE",
    label: "Late",
    checked: "has-checked:bg-amber-700 has-checked:text-white",
  },
];

export default function AttendanceRoster({
  roster,
  subjectId,
  date,
  period,
  busy,
  onReload,
  onSaved,
  onDirtyChange,
}: {
  roster: Roster;
  subjectId: string;
  date: string;
  period: number;
  /** The roster is being fetched again, so saving must wait. */
  busy: boolean;
  onReload: () => void;
  onSaved: (message: string) => void;
  /** Told whether there are marks that have not been saved. */
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { session, students } = roster;
  const [marks, setMarks] = useState<Record<string, Status>>(() =>
    Object.fromEntries(
      students.flatMap((student) =>
        student.status ? [[student.id, student.status]] : [],
      ),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const count = (status: Status) =>
    students.filter((student) => marks[student.id] === status).length;
  const unmarked = students.filter((student) => !marks[student.id]).length;
  const changed = students.some(
    (student) => (marks[student.id] ?? null) !== student.status,
  );
  useEffect(() => {
    onDirtyChange(changed);
    return () => onDirtyChange(false);
  }, [changed, onDirtyChange]);

  // A new class needs everyone marked. An old one only needs a change.
  const canSave = !busy && (session ? changed : unmarked === 0);

  function markAll(status: Status) {
    setMarks(
      Object.fromEntries(students.map((student) => [student.id, status])),
    );
  }

  async function save() {
    setSaving(true);
    setError("");
    setConflict(false);

    const records = students.flatMap((student) =>
      marks[student.id]
        ? [{ studentId: student.id, status: marks[student.id] }]
        : [],
    );

    try {
      if (session) {
        await apiFetch(`/api/teacher/attendance/sessions/${session.id}`, {
          method: "PUT",
          body: { version: session.version, records },
        });
        onSaved("Attendance updated.");
      } else {
        await apiFetch("/api/teacher/attendance", {
          method: "POST",
          body: { subjectId, date, period, records },
        });
        onSaved("Attendance saved.");
      }
    } catch (err) {
      setError(errorMessage(err));
      setConflict(err instanceof ClientApiError && err.status === 409);
    } finally {
      setSaving(false);
    }
  }

  function reload() {
    setError("");
    setConflict(false);
    onReload();
  }

  if (students.length === 0) {
    return (
      <EmptyState
        title="No students enrolled"
        message="An administrator enrolls students in subjects."
      />
    );
  }

  return (
    <Card
      title={`${session ? "Edit" : "Mark"} attendance: ${formatDate(date)}, period ${period}`}
      subtitle={
        session
          ? "This class is already recorded. Changes are kept in the history."
          : "Mark every student, then save."
      }
      actions={
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => markAll("PRESENT")}>
            All present
          </Button>
          <Button variant="secondary" size="sm" onClick={() => markAll("ABSENT")}>
            All absent
          </Button>
        </div>
      }
    >
      <Table
        caption="Attendance for each student"
        rows={students}
        rowKey={(row) => row.id}
        columns={[
          { header: "Roll no.", cell: (row) => row.rollNumber },
          { header: "Student", cell: (row) => row.name },
          {
            header: "Status",
            cell: (row) => (
              <fieldset className="inline-flex gap-1">
                <legend className="sr-only">Status of {row.name}</legend>
                {OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`relative cursor-pointer rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold has-focus-visible:outline-2 has-focus-visible:outline-indigo-600 ${option.checked}`}
                  >
                    <input
                      type="radio"
                      name={`status-${row.id}`}
                      className="sr-only"
                      checked={marks[row.id] === option.value}
                      onChange={() =>
                        setMarks((current) => ({
                          ...current,
                          [row.id]: option.value,
                        }))
                      }
                    />
                    {option.label}
                  </label>
                ))}
              </fieldset>
            ),
          },
        ]}
      />

      {error && (
        <div className="mt-4">
          <Alert tone="error">
            {error}
            {conflict && (
              <Button
                variant="secondary"
                size="sm"
                className="ml-3"
                onClick={reload}
              >
                Reload
              </Button>
            )}
          </Alert>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500" role="status">
          Present {count("PRESENT")}, absent {count("ABSENT")}, late{" "}
          {count("LATE")}, not marked {unmarked}
        </p>
        <div className="flex gap-2">
          {session && (
            <Button
              variant="ghost"
              aria-expanded={showHistory}
              onClick={() => setShowHistory((value) => !value)}
            >
              {showHistory ? "Hide history" : "Show history"}
            </Button>
          )}
          <Button onClick={save} loading={saving} disabled={!canSave}>
            {session ? "Save changes" : "Save attendance"}
          </Button>
        </div>
      </div>

      {session && showHistory && <AttendanceHistory sessionId={session.id} />}
    </Card>
  );
}

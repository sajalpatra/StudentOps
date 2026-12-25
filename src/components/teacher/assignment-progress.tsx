"use client";

// Who has turned in what, and grading it.

import { useState, type FormEvent } from "react";
import type { AssignmentProgress } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";
import { fileSizeText } from "@/lib/submissions";

type Student = AssignmentProgress["students"][number];

function badge(student: Student): { label: string; tone: BadgeTone } {
  if (student.grade !== null) {
    return { label: `Graded ${student.grade}/100`, tone: "green" };
  }
  if (student.status === "COMPLETED") {
    return { label: "Turned in", tone: "brand" };
  }
  return { label: "Not turned in", tone: "neutral" };
}

function Review({
  assignmentId,
  student,
  onSaved,
}: {
  assignmentId: string;
  student: Student;
  onSaved: () => void;
}) {
  const [grade, setGrade] = useState(student.grade?.toString() ?? "");
  const [feedback, setFeedback] = useState(student.feedback ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(value: number | null) {
    setSaving(true);
    setError("");
    try {
      await apiFetch(
        `/api/teacher/assignments/${assignmentId}/submissions/${student.id}`,
        { method: "PUT", body: { grade: value, feedback } },
      );
      onSaved();
    } catch (failure) {
      setError(errorMessage(failure));
      setSaving(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    save(Number(grade));
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3">
      {student.answer && (
        <p className="whitespace-pre-line break-words rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          {student.answer}
        </p>
      )}
      {student.fileName && (
        <a
          href={`/api/submissions/${student.submissionId}/file`}
          className="block break-all text-sm font-semibold text-brand-600 hover:underline"
        >
          Download {student.fileName} ({fileSizeText(student.fileSize ?? 0)})
        </a>
      )}
      {!student.answer && !student.fileName && (
        <p className="text-sm text-slate-500">
          Marked as done without an attachment.
        </p>
      )}

      <Input
        label="Grade out of 100"
        type="number"
        min={0}
        max={100}
        step={1}
        required
        value={grade}
        onChange={(event) => setGrade(event.target.value)}
      />
      <Textarea
        label="Feedback"
        rows={3}
        maxLength={2000}
        value={feedback}
        onChange={(event) => setFeedback(event.target.value)}
      />
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" loading={saving}>
          Save grade
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={saving}
          onClick={() => save(null)}
        >
          Send back
        </Button>
      </div>
    </form>
  );
}

export default function AssignmentProgressList({
  assignmentId,
}: {
  assignmentId: string;
}) {
  const { data, error, loading, reload } = useApi<AssignmentProgress>(
    `/api/teacher/assignments/${assignmentId}`,
  );
  const [openId, setOpenId] = useState<string | null>(null);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Spinner />;

  if (data.students.length === 0) {
    return <EmptyState title="No students enrolled" />;
  }

  return (
    <ul className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
      {data.students.map((student) => (
        <li key={student.id} className="py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">
                {student.name}
              </p>
              <p className="text-xs text-slate-500">
                {student.rollNumber}
                {student.completedAt &&
                  `, turned in ${formatDateTime(student.completedAt)}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={badge(student).tone}>{badge(student).label}</Badge>
              {student.submissionId && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={openId === student.id}
                  onClick={() =>
                    setOpenId(openId === student.id ? null : student.id)
                  }
                >
                  {openId === student.id ? "Close" : "Review"}
                </Button>
              )}
            </div>
          </div>
          {openId === student.id && student.submissionId && (
            <Review
              assignmentId={assignmentId}
              student={student}
              onSaved={() => {
                setOpenId(null);
                reload();
              }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

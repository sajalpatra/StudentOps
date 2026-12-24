"use client";

import { useState, type FormEvent } from "react";
import SubjectSelect from "@/components/teacher/subject-select";
import type { AssignmentRow, SubjectOption } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { isPastDay, todayDateOnly, toDateOnly } from "@/lib/dates";

export default function AssignmentForm({
  subjects,
  defaultSubjectId,
  assignment,
  onCancel,
  onSaved,
}: {
  subjects: SubjectOption[];
  defaultSubjectId: string;
  /** null when creating. */
  assignment: AssignmentRow | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [subjectId, setSubjectId] = useState(defaultSubjectId);
  const [title, setTitle] = useState(assignment?.title ?? "");
  const [description, setDescription] = useState(assignment?.description ?? "");
  const [dueDate, setDueDate] = useState(
    assignment ? toDateOnly(assignment.dueDate) : "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  // A closed assignment may keep its old date while the text is corrected.
  const keepsOldDate = assignment !== null && isPastDay(assignment.dueDate);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});

    const fields = { title, description, dueDate };

    try {
      if (assignment) {
        await apiFetch(`/api/teacher/assignments/${assignment.id}`, {
          method: "PATCH",
          body: fields,
        });
        onSaved("Assignment updated.");
      } else {
        await apiFetch("/api/teacher/assignments", {
          method: "POST",
          body: { ...fields, subjectId },
        });
        onSaved("Assignment created.");
      }
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ClientApiError) setFieldErrors(err.details ?? {});
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {!assignment && (
        <SubjectSelect
          subjects={subjects}
          value={subjectId}
          onChange={setSubjectId}
        />
      )}
      <Input
        label="Title"
        required
        maxLength={120}
        value={title}
        error={fieldErrors.title?.[0]}
        onChange={(event) => setTitle(event.target.value)}
        data-autofocus
      />
      <Textarea
        label="Description (optional)"
        maxLength={2000}
        value={description}
        error={fieldErrors.description?.[0]}
        onChange={(event) => setDescription(event.target.value)}
      />
      <Input
        label="Deadline"
        type="date"
        required
        min={keepsOldDate ? undefined : todayDateOnly()}
        value={dueDate}
        error={fieldErrors.dueDate?.[0]}
        onChange={(event) => setDueDate(event.target.value)}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {assignment ? "Save changes" : "Create"}
        </Button>
      </div>
    </form>
  );
}

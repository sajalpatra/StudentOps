"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { toDateOnly } from "@/lib/dates";
import { TASK_STATUS } from "./status";
import type { TaskItem, TaskStatus } from "./types";

/** Creates a task, or edits `task` when one is given. */
export default function TaskForm({
  task,
  onSaved,
  onCancel,
}: {
  task: TaskItem | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [dueDate, setDueDate] = useState(
    task?.dueDate ? toDateOnly(task.dueDate) : "",
  );
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "TODO");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setFieldErrors({});

    try {
      await apiFetch(
        task ? `/api/student/tasks/${task.id}` : "/api/student/tasks",
        {
          method: task ? "PATCH" : "POST",
          body: { title, description, dueDate: dueDate || null, status },
        },
      );
      onSaved();
    } catch (err) {
      setMessage(errorMessage(err));
      if (err instanceof ClientApiError) setFieldErrors(err.details ?? {});
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      {message && <Alert tone="error">{message}</Alert>}

      <Input
        label="Title"
        value={title}
        maxLength={120}
        onChange={(event) => setTitle(event.target.value)}
        error={fieldErrors.title?.[0]}
        data-autofocus
      />
      <Textarea
        label="Description (optional)"
        value={description}
        maxLength={1000}
        onChange={(event) => setDescription(event.target.value)}
        error={fieldErrors.description?.[0]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Due date (optional)"
          type="date"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          error={fieldErrors.dueDate?.[0]}
        />
        <Select
          label="Status"
          value={status}
          onChange={(event) => setStatus(event.target.value as TaskStatus)}
        >
          {Object.entries(TASK_STATUS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {task ? "Save changes" : "Add task"}
        </Button>
      </div>
    </form>
  );
}

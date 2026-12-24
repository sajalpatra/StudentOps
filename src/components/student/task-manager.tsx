"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import FilterTabs from "./filter-tabs";
import { TASK_STATUS } from "./status";
import TaskForm from "./task-form";
import type { TaskItem } from "./types";

type Filter = "open" | "completed" | "all";

export default function TaskManager() {
  const { data, error, loading, reload } = useApi<{ tasks: TaskItem[] }>(
    "/api/student/tasks",
  );
  const [filter, setFilter] = useState<Filter>("open");
  const [form, setForm] = useState<{ task: TaskItem | null } | null>(null);
  const [target, setTarget] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  function done(text: string) {
    setMessage(text);
    setActionError("");
    reload();
  }

  async function toggle(task: TaskItem) {
    const completed = task.status === "COMPLETED";
    setTogglingId(task.id);
    setMessage("");
    setActionError("");

    try {
      await apiFetch(`/api/student/tasks/${task.id}`, {
        method: "PATCH",
        body: { status: completed ? "TODO" : "COMPLETED" },
      });
      done(completed ? "Task reopened." : "Task completed.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setTogglingId(null);
    }
  }

  async function remove() {
    if (!target) return;
    setDeleting(true);
    setDeleteError("");

    try {
      await apiFetch(`/api/student/tasks/${target.id}`, { method: "DELETE" });
      setTarget(null);
      done("Task deleted.");
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  const all = data?.tasks ?? [];
  const groups: Record<Filter, TaskItem[]> = {
    open: all.filter((task) => task.status !== "COMPLETED"),
    completed: all.filter((task) => task.status === "COMPLETED"),
    all,
  };
  const addButton = (
    <Button onClick={() => setForm({ task: null })}>+ Add task</Button>
  );

  return (
    <>
      <PageHeader
        title="My tasks"
        description="Your own to-do list. Only you can see it."
        actions={addButton}
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading tasks..." />}
      {message && (
        <Alert tone="success" onDismiss={() => setMessage("")}>
          {message}
        </Alert>
      )}
      {actionError && (
        <Alert tone="error" onDismiss={() => setActionError("")}>
          {actionError}
        </Alert>
      )}

      {data && (
        <>
          <FilterTabs
            label="Filter tasks"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "open", label: "Open", count: groups.open.length },
              {
                value: "completed",
                label: "Completed",
                count: groups.completed.length,
              },
              { value: "all", label: "All", count: all.length },
            ]}
          />

          <Card>
            {groups[filter].length === 0 ? (
              <EmptyState
                title={
                  all.length === 0
                    ? "No tasks yet"
                    : filter === "open"
                      ? "Nothing left to do"
                      : "Nothing completed yet"
                }
                message={
                  all.length === 0
                    ? "Add your first task to keep track of it."
                    : undefined
                }
                action={all.length === 0 ? addButton : undefined}
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {groups[filter].map((task) => (
                  <li
                    key={task.id}
                    className="flex flex-col justify-between gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0">
                      <p
                        className={`break-words text-sm font-semibold ${task.status === "COMPLETED" ? "text-slate-500 line-through" : "text-slate-900"}`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="mt-1 whitespace-pre-line break-words text-xs text-slate-500">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge tone={TASK_STATUS[task.status].tone}>
                          {TASK_STATUS[task.status].label}
                        </Badge>
                        <Badge>
                          {task.dueDate
                            ? `Due ${formatDate(task.dueDate)}`
                            : "No due date"}
                        </Badge>
                        {task.overdue && <Badge tone="red">Overdue</Badge>}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={togglingId === task.id}
                        disabled={togglingId !== null}
                        aria-label={`${task.status === "COMPLETED" ? "Reopen" : "Mark done"}: ${task.title}`}
                        onClick={() => toggle(task)}
                      >
                        {task.status === "COMPLETED" ? "Reopen" : "Mark done"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${task.title}`}
                        onClick={() => setForm({ task })}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${task.title}`}
                        onClick={() => setTarget(task)}
                      >
                        Delete
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.task ? "Edit task" : "New task"}
      >
        {form && (
          <TaskForm
            task={form.task}
            onCancel={() => setForm(null)}
            onSaved={() => {
              done(form.task ? "Task updated." : "Task added.");
              setForm(null);
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={target !== null}
        title="Delete task?"
        message={`"${target?.title}" will be permanently removed.`}
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={remove}
        onCancel={() => {
          setTarget(null);
          setDeleteError("");
        }}
      />
    </>
  );
}

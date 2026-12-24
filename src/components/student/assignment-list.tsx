"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import FilterTabs from "./filter-tabs";
import { TASK_STATUS } from "./status";
import type { AssignmentItem, TaskStatus } from "./types";

type Filter = "pending" | "completed" | "all";

export default function AssignmentList() {
  const { data, error, loading, reload } = useApi<{
    assignments: AssignmentItem[];
  }>("/api/student/assignments");
  const [filter, setFilter] = useState<Filter>("pending");
  const [change, setChange] = useState<{
    id: string;
    status: TaskStatus;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  // One change at a time, until the list has been fetched again.
  const busy = saving || loading;

  async function setStatus(item: AssignmentItem, status: TaskStatus) {
    setChange({ id: item.id, status });
    setSaving(true);
    setMessage("");
    setSaveError("");

    try {
      await apiFetch(`/api/student/assignments/${item.id}`, {
        method: "PUT",
        body: { status },
      });
      setMessage(
        `"${item.title}" marked as ${TASK_STATUS[status].label.toLowerCase()}.`,
      );
      reload();
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const all = data?.assignments ?? [];
  const groups: Record<Filter, AssignmentItem[]> = {
    pending: all.filter((item) => item.status !== "COMPLETED"),
    completed: all.filter((item) => item.status === "COMPLETED"),
    all,
  };

  return (
    <>
      <PageHeader
        title="Assignments"
        description="Work set for the subjects you are enrolled in."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading assignments..." />}
      {message && (
        <Alert tone="success" onDismiss={() => setMessage("")}>
          {message}
        </Alert>
      )}
      {saveError && (
        <Alert tone="error" onDismiss={() => setSaveError("")}>
          {saveError}
        </Alert>
      )}

      {data && (
        <>
          <FilterTabs
            label="Filter assignments"
            value={filter}
            onChange={setFilter}
            options={[
              {
                value: "pending",
                label: "Pending",
                count: groups.pending.length,
              },
              {
                value: "completed",
                label: "Completed",
                count: groups.completed.length,
              },
              { value: "all", label: "All", count: all.length },
            ]}
          />

          {groups[filter].length === 0 ? (
            <Card>
              <EmptyState
                title={
                  all.length === 0
                    ? "No assignments yet"
                    : filter === "pending"
                      ? "You are all caught up"
                      : "Nothing completed yet"
                }
                message={
                  all.length === 0
                    ? "Assignments from your teachers will appear here."
                    : undefined
                }
              />
            </Card>
          ) : (
            <ul className="space-y-4">
              {groups[filter].map((item) => (
                <li key={item.id}>
                  <Card>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <h2 className="break-words text-base font-bold text-slate-900">
                          {item.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.subjectCode} · {item.subjectName}
                        </p>
                        {item.description && (
                          <p className="mt-3 whitespace-pre-line break-words text-sm text-slate-600">
                            {item.description}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Badge>Due {formatDate(item.dueDate)}</Badge>
                          <Badge tone={TASK_STATUS[item.status].tone}>
                            {TASK_STATUS[item.status].label}
                          </Badge>
                          {item.overdue && <Badge tone="red">Overdue</Badge>}
                          {item.completedLate && (
                            <Badge tone="amber">Completed late</Badge>
                          )}
                        </div>
                      </div>
                      <div className="w-full shrink-0 sm:w-44">
                        <Select
                          label="My progress"
                          aria-label={`My progress on ${item.title}`}
                          value={
                            busy && change?.id === item.id
                              ? change.status
                              : item.status
                          }
                          disabled={busy}
                          onChange={(event) =>
                            setStatus(item, event.target.value as TaskStatus)
                          }
                        >
                          {Object.entries(TASK_STATUS).map(
                            ([value, { label }]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        </Select>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

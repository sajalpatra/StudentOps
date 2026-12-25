"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import AssignmentWork from "./assignment-work";
import FilterTabs from "./filter-tabs";
import type { AssignmentItem } from "./types";

type Filter = "pending" | "completed" | "all";

function workBadge(item: AssignmentItem) {
  if (item.grade !== null) {
    return { label: `Graded ${item.grade}/100`, tone: "green" as const };
  }
  if (item.status === "COMPLETED") {
    return { label: "Turned in", tone: "brand" as const };
  }
  return item.feedback
    ? { label: "Sent back", tone: "amber" as const }
    : { label: "Not turned in", tone: "neutral" as const };
}

export default function AssignmentList() {
  const { data, error, loading, reload } = useApi<{
    assignments: AssignmentItem[];
  }>("/api/student/assignments");
  const [filter, setFilter] = useState<Filter>("pending");
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const all = data?.assignments ?? [];
  const open = all.find((item) => item.id === openId);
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
                label: "Turned in",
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
                      : "Nothing turned in yet"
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
                        <h2 className="break-words text-base font-semibold text-slate-900">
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
                          <Badge tone={workBadge(item).tone}>
                            {workBadge(item).label}
                          </Badge>
                          {item.overdue && <Badge tone="red">Overdue</Badge>}
                          {item.completedLate && (
                            <Badge tone="amber">Turned in late</Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        variant={
                          item.status === "COMPLETED" ? "secondary" : "primary"
                        }
                        size="sm"
                        className="shrink-0"
                        onClick={() => setOpenId(item.id)}
                      >
                        {item.status === "COMPLETED" ? "View work" : "Add work"}
                      </Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <Modal
        open={open !== undefined}
        onClose={() => setOpenId(null)}
        title={open?.title ?? ""}
      >
        {open && (
          <AssignmentWork
            item={open}
            onSaved={(text) => {
              setOpenId(null);
              setMessage(text);
              reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}

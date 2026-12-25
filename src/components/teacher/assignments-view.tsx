"use client";

import { useState } from "react";
import AssignmentForm from "@/components/teacher/assignment-form";
import AssignmentProgressList from "@/components/teacher/assignment-progress";
import SubjectSelect from "@/components/teacher/subject-select";
import type { AssignmentRow, SubjectOption } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDate, isPastDay } from "@/lib/dates";

// Which dialog is open.
type Dialog =
  | { type: "create" }
  | { type: "edit" | "progress" | "delete"; assignment: AssignmentRow }
  | null;

export default function AssignmentsView({
  subjects,
  initialSubjectId,
}: {
  subjects: SubjectOption[];
  /** Empty means all subjects. */
  initialSubjectId: string;
}) {
  const { data, error, loading, reload } = useApi<{
    assignments: AssignmentRow[];
  }>("/api/teacher/assignments");
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const rows = (data?.assignments ?? []).filter(
    (assignment) => !subjectId || assignment.subjectId === subjectId,
  );

  function close() {
    setDialog(null);
    setDeleteError("");
  }

  function done(text: string) {
    close();
    setMessage(text);
    reload();
  }

  async function remove() {
    if (dialog?.type !== "delete") return;
    setDeleting(true);
    setDeleteError("");

    try {
      await apiFetch(`/api/teacher/assignments/${dialog.assignment.id}`, {
        method: "DELETE",
      });
      done("Assignment deleted.");
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      {message && (
        <Alert tone="success" onDismiss={() => setMessage("")}>
          {message}
        </Alert>
      )}

      <Card>
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="sm:w-80">
            <SubjectSelect
              subjects={subjects}
              value={subjectId}
              onChange={setSubjectId}
              allLabel="All subjects"
            />
          </div>
          <Button onClick={() => setDialog({ type: "create" })}>
            New assignment
          </Button>
        </div>

        {error && <ErrorState message={error} onRetry={reload} />}
        {loading && !data && <Spinner label="Loading assignments..." />}

        {data && (
          <Table
            caption="Assignments"
            rows={rows}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title="No assignments yet"
                message="Create one and your enrolled students will see it."
              />
            }
            columns={[
              {
                header: "Title",
                cell: (row) => (
                  <>
                    <span className="block font-semibold text-slate-900">
                      {row.title}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {row.subjectCode} - {row.subjectName}
                    </span>
                  </>
                ),
              },
              {
                header: "Deadline",
                cell: (row) => (
                  <>
                    <span className="mr-2">{formatDate(row.dueDate)}</span>
                    {isPastDay(row.dueDate) ? (
                      <Badge>Deadline passed</Badge>
                    ) : (
                      <Badge tone="green">Open</Badge>
                    )}
                  </>
                ),
              },
              {
                header: "Turned in",
                cell: (row) => `${row.completed} of ${row.studentCount}`,
              },
              {
                header: "Actions",
                cell: (row) => (
                  <div className="flex flex-wrap justify-end gap-1 md:justify-start">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setDialog({ type: "progress", assignment: row })
                      }
                    >
                      Submissions
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDialog({ type: "edit", assignment: row })
                      }
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDialog({ type: "delete", assignment: row })
                      }
                    >
                      Delete
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        open={dialog?.type === "create" || dialog?.type === "edit"}
        onClose={close}
        title={dialog?.type === "edit" ? "Edit assignment" : "New assignment"}
      >
        <AssignmentForm
          subjects={subjects}
          defaultSubjectId={subjectId || subjects[0].id}
          assignment={dialog?.type === "edit" ? dialog.assignment : null}
          onCancel={close}
          onSaved={done}
        />
      </Modal>

      <Modal
        open={dialog?.type === "progress"}
        onClose={close}
        title={
          dialog?.type === "progress" ? dialog.assignment.title : "Submissions"
        }
      >
        {dialog?.type === "progress" && (
          <AssignmentProgressList assignmentId={dialog.assignment.id} />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog?.type === "delete"}
        title="Delete assignment?"
        message={
          dialog?.type === "delete"
            ? `"${dialog.assignment.title}" and all submitted work and grades will be removed.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        error={deleteError}
        onConfirm={remove}
        onCancel={close}
      />
    </>
  );
}

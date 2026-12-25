"use client";

import { useState } from "react";
import NoticeForm from "@/components/teacher/notice-form";
import type { NoticeRow, NoticesResponse } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";

type Dialog =
  | { type: "create" }
  | { type: "edit" | "delete"; notice: NoticeRow }
  | null;

export default function NoticesView() {
  const { data, error, loading, reload } = useApi<NoticesResponse>(
    "/api/teacher/notices",
  );
  const [dialog, setDialog] = useState<Dialog>(null);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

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
      await apiFetch(`/api/teacher/notices/${dialog.notice.id}`, {
        method: "DELETE",
      });
      done("Notice deleted.");
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Notices"
        description={
          data
            ? `Notices you publish are seen by the ${data.department} department.`
            : "College and department notices."
        }
        actions={
          <Button onClick={() => setDialog({ type: "create" })} disabled={!data}>
            New notice
          </Button>
        }
      />

      {message && (
        <Alert tone="success" onDismiss={() => setMessage("")}>
          {message}
        </Alert>
      )}

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading notices..." />}

      {data && data.notices.length === 0 && (
        <EmptyState title="No notices yet" />
      )}

      {data?.notices.map((notice) => (
        <Card key={notice.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words text-base font-semibold text-slate-900">
                {notice.title}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <Badge tone={notice.departmentCode ? "brand" : "sky"}>
                  {notice.departmentCode ?? "Whole college"}
                </Badge>
                {notice.authorName ?? "StudentOps"},{" "}
                {formatDateTime(notice.createdAt)}
              </p>
            </div>
            {notice.canDelete && (
              <div className="flex gap-1">
                {notice.canEdit && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setDialog({ type: "edit", notice })}
                  >
                    Edit
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDialog({ type: "delete", notice })}
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">
            {notice.body}
          </p>
        </Card>
      ))}

      <Modal
        open={dialog?.type === "create" || dialog?.type === "edit"}
        onClose={close}
        title={dialog?.type === "edit" ? "Edit notice" : "New notice"}
      >
        <NoticeForm
          notice={dialog?.type === "edit" ? dialog.notice : null}
          onCancel={close}
          onSaved={done}
        />
      </Modal>

      <ConfirmDialog
        open={dialog?.type === "delete"}
        title="Delete notice?"
        message={
          dialog?.type === "delete"
            ? `"${dialog.notice.title}" will no longer be shown to anyone.`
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

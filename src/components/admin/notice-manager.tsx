"use client";

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import { withCurrent } from "@/components/admin/options";
import type { Academics, Notice } from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, useApi } from "@/lib/client-api";
import { formatDateTime } from "@/lib/dates";
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX } from "@/lib/notice-fields";

export default function NoticeManager() {
  const { data, error, loading, reload } = useApi<{ notices: Notice[] }>(
    "/api/admin/notices",
  );
  const academics = useApi<Academics>("/api/admin/academics");
  const departments = academics.data?.departments.map((d) => d.code) ?? [];

  const [editing, setEditing] = useState<Notice | "new" | null>(null);
  const [deleting, setDeleting] = useState<Notice | null>(null);
  const [notice, setNotice] = useState("");
  const current = editing === "new" ? null : editing;

  async function save(form: FormData) {
    await apiFetch(
      current ? `/api/admin/notices/${current.id}` : "/api/admin/notices",
      {
        method: current ? "PATCH" : "POST",
        body: {
          title: text(form, "title"),
          body: text(form, "body"),
          departmentCode: text(form, "departmentCode") || null,
        },
      },
    );
    setNotice(current ? "Notice updated." : "Notice published.");
    setEditing(null);
    reload();
  }

  async function remove(target: Notice) {
    await apiFetch(`/api/admin/notices/${target.id}`, { method: "DELETE" });
    setNotice("Notice deleted.");
    reload();
  }

  return (
    <>
      <PageHeader
        title="Notices"
        description="Announcements for the whole college or one department."
        actions={
          <Button disabled={!academics.data} onClick={() => setEditing("new")}>
            New notice
          </Button>
        }
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {academics.error && (
        <ErrorState message={academics.error} onRetry={academics.reload} />
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && data.notices.length === 0 && (
        <EmptyState
          title="No notices yet"
          message="Published notices appear here."
        />
      )}

      {data?.notices.length === 100 && (
        <p className="text-xs text-slate-500">Showing the latest 100.</p>
      )}

      {data?.notices.map((item) => (
        <Card key={item.id}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={item.departmentCode ? "sky" : "brand"}>
              {item.departmentCode ?? "Whole college"}
            </Badge>
            <p className="text-xs text-slate-500">
              {formatDateTime(item.createdAt)}
              {item.author && ` · ${item.author.name}`}
            </p>
          </div>
          <h2 className="mt-3 break-words text-base font-semibold text-slate-900">
            {item.title}
          </h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
            {item.body}
          </p>
          <div className="mt-4 flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!academics.data}
              onClick={() => setEditing(item)}
            >
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDeleting(item)}>
              Delete
            </Button>
          </div>
        </Card>
      ))}

      {editing && (
        <FormModal
          title={current ? "Edit notice" : "New notice"}
          submitLabel={current ? "Save" : "Publish"}
          onClose={() => setEditing(null)}
          onSubmit={save}
        >
          {(errors) => (
            <>
              <Input
                label="Title"
                name="title"
                required
                maxLength={NOTICE_TITLE_MAX}
                defaultValue={current?.title}
                error={errors.title?.[0]}
              />
              <Textarea
                label="Message"
                name="body"
                required
                rows={6}
                maxLength={NOTICE_BODY_MAX}
                defaultValue={current?.body}
                error={errors.body?.[0]}
              />
              <Select
                label="Audience"
                name="departmentCode"
                defaultValue={current?.departmentCode ?? ""}
                error={errors.departmentCode?.[0]}
              >
                <option value="">Whole college</option>
                {withCurrent(departments, current?.departmentCode).map(
                  (code) => (
                    <option key={code}>{code}</option>
                  ),
                )}
              </Select>
            </>
          )}
        </FormModal>
      )}

      {deleting && (
        <ConfirmAction
          title="Delete notice?"
          message={`"${deleting.title}" will be removed for everyone.`}
          confirmLabel="Delete"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

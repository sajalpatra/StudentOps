"use client";

import { useState, type FormEvent } from "react";
import type { NoticeRow } from "@/components/teacher/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX } from "@/lib/notice-fields";

export default function NoticeForm({
  notice,
  onCancel,
  onSaved,
}: {
  /** null when creating. */
  notice: NoticeRow | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(notice?.title ?? "");
  const [body, setBody] = useState(notice?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});

    try {
      await apiFetch(
        notice ? `/api/teacher/notices/${notice.id}` : "/api/teacher/notices",
        { method: notice ? "PATCH" : "POST", body: { title, body } },
      );
      onSaved(notice ? "Notice updated." : "Notice published.");
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ClientApiError) setFieldErrors(err.details ?? {});
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Input
        label="Title"
        required
        maxLength={NOTICE_TITLE_MAX}
        value={title}
        error={fieldErrors.title?.[0]}
        onChange={(event) => setTitle(event.target.value)}
        data-autofocus
      />
      <Textarea
        label="Message"
        required
        rows={6}
        maxLength={NOTICE_BODY_MAX}
        value={body}
        error={fieldErrors.body?.[0]}
        onChange={(event) => setBody(event.target.value)}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {notice ? "Save changes" : "Publish"}
        </Button>
      </div>
    </form>
  );
}

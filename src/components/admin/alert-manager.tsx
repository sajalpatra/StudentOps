"use client";

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, useApi } from "@/lib/client-api";

type Preview = {
  configured: boolean;
  students: {
    name: string;
    email: string;
    sentToday: boolean;
    sections: { title: string; lines: string[] }[];
  }[];
};

export default function AlertManager() {
  const { data, error, loading, reload } =
    useApi<Preview>("/api/admin/alerts");
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState("");

  async function send() {
    const { sent, failed, skipped } = await apiFetch<{
      sent: number;
      failed: number;
      skipped: number;
    }>("/api/admin/alerts", { method: "POST" });

    setNotice(`Sent ${sent}. Failed ${failed}. Skipped ${skipped}.`);
    reload();
  }

  return (
    <>
      <PageHeader
        title="Email alerts"
        description="Low attendance, and deadlines in the next 3 days. One email a day for each student at most."
        actions={
          <Button
            disabled={!data?.configured || data.students.length === 0}
            onClick={() => setConfirming(true)}
          >
            Send now
          </Button>
        }
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && !data.configured && (
        <Alert tone="info">
          Preview only: no email is sent. To send, add BREVO_API_KEY and
          EMAIL_FROM to the server settings and restart.
        </Alert>
      )}

      {data && data.students.length === 0 && (
        <EmptyState
          title="Nothing to send"
          message="No student needs a warning today."
        />
      )}

      {data?.students.map((student) => (
        <Card key={student.email}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="break-words text-base font-semibold text-slate-900">
                {student.name}
              </h2>
              <p className="break-words text-xs text-slate-500">
                {student.email}
              </p>
            </div>
            {student.sentToday && <Badge tone="green">Sent today</Badge>}
          </div>
          {student.sections.map((section) => (
            <div key={section.title} className="mt-3">
              <p className="text-sm font-semibold text-slate-800">
                {section.title}
              </p>
              <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                {section.lines.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
      ))}

      {confirming && (
        <ConfirmAction
          title="Send alert emails?"
          message={`${data?.students.length} students have something to be told. Anyone already emailed today is skipped.`}
          confirmLabel="Send"
          onConfirm={send}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}

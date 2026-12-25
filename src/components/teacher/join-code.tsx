"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmAction from "@/components/admin/confirm-action";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFetch, errorMessage } from "@/lib/client-api";

/** Shows a subject's join code, and lets its teacher copy or change it. */
export default function JoinCode({
  subjectId,
  subjectName,
  joinCode,
}: {
  subjectId: string;
  subjectName: string;
  joinCode: string | null;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState<"replace" | "off" | null>(null);

  async function save(method: "POST" | "DELETE") {
    await apiFetch(`/api/teacher/subjects/${subjectId}/join-code`, { method });
    setCopied(false);
    // The code is rendered on the server.
    router.refresh();
  }

  async function create() {
    setSaving(true);
    setError("");
    try {
      await save("POST");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(joinCode ?? "");
      setCopied(true);
    } catch {
      setError("Could not copy. Select the code and copy it yourself.");
    }
  }

  return (
    <div className="mt-3 space-y-2">
      {error && <Alert tone="error">{error}</Alert>}
      {joinCode ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
          <p className="mr-1 text-xs text-slate-500">
            Join code{" "}
            <span className="ml-1 select-all font-mono text-base font-semibold tracking-widest text-slate-900">
              {joinCode}
            </span>
          </p>
          <Button size="sm" variant="secondary" onClick={copy}>
            <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking("replace")}>
            New code
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAsking("off")}>
            Turn off
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="secondary" loading={saving} onClick={create}>
          Create join code
        </Button>
      )}

      {asking && (
        <ConfirmAction
          title={asking === "replace" ? "Make a new code?" : "Turn off joining?"}
          message={`The current code for ${subjectName} will stop working. Students who already joined stay in the course.`}
          confirmLabel={asking === "replace" ? "New code" : "Turn off"}
          danger={asking === "off"}
          onConfirm={() => save(asking === "replace" ? "POST" : "DELETE")}
          onClose={() => setAsking(null)}
        />
      )}
    </div>
  );
}

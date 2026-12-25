"use client";

// One student's work on one assignment: write, attach, turn in, or take back.

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Textarea } from "@/components/ui/field";
import { apiFetch, errorMessage } from "@/lib/client-api";
import {
  FILE_RULE,
  FILE_TYPES,
  fileProblem,
  fileSizeText,
  MAX_ANSWER_LENGTH,
} from "@/lib/submissions";
import type { AssignmentItem } from "./types";

export default function AssignmentWork({
  item,
  onSaved,
}: {
  item: AssignmentItem;
  onSaved: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const turnedIn = item.status === "COMPLETED";
  const graded = item.grade !== null;
  const url = `/api/student/assignments/${item.id}/submission`;

  async function send(method: "POST" | "DELETE", body?: FormData) {
    setSaving(true);
    setError("");
    try {
      await apiFetch(url, { method, body });
      onSaved(
        method === "POST"
          ? `"${item.title}" turned in.`
          : `"${item.title}" unsubmitted.`,
      );
    } catch (failure) {
      setError(errorMessage(failure));
      setSaving(false);
    }
  }

  function turnIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    const problem =
      file instanceof File && file.size > 0 ? fileProblem(file) : null;

    if (problem) return setError(problem);
    send("POST", form);
  }

  const attachment = item.fileName && (
    <a
      href={`/api/submissions/${item.submissionId}/file`}
      className="break-all text-sm font-semibold text-brand-600 hover:underline"
    >
      {item.fileName} ({fileSizeText(item.fileSize ?? 0)})
    </a>
  );

  return (
    <div className="space-y-4">
      {item.description && (
        <p className="whitespace-pre-line break-words text-sm text-slate-600">
          {item.description}
        </p>
      )}

      {graded && (
        <Alert tone="success">Grade: {item.grade} out of 100</Alert>
      )}
      {item.feedback && (
        <div>
          <p className="text-sm font-semibold text-slate-800">
            Teacher&apos;s feedback
          </p>
          <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-600">
            {item.feedback}
          </p>
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}

      {turnedIn ? (
        <>
          <div>
            <p className="text-sm font-semibold text-slate-800">Your work</p>
            {item.answer && (
              <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-600">
                {item.answer}
              </p>
            )}
            <p className="mt-1">{attachment}</p>
            {!item.answer && !item.fileName && (
              <p className="text-sm text-slate-500">
                Marked as done without an attachment.
              </p>
            )}
          </div>
          {!graded && (
            <Button
              variant="secondary"
              loading={saving}
              onClick={() => send("DELETE")}
            >
              Unsubmit
            </Button>
          )}
        </>
      ) : (
        !graded && (
          <form onSubmit={turnIn} className="space-y-4">
            <Textarea
              label="Your answer"
              name="answer"
              rows={6}
              maxLength={MAX_ANSWER_LENGTH}
              defaultValue={item.answer ?? ""}
            />
            {item.fileName && (
              <div className="space-y-2">
                <p>{attachment}</p>
                <Checkbox name="removeFile" value="1" label="Remove this file" />
              </div>
            )}
            <Input
              label={item.fileName ? "Replace the file" : "Attach a file"}
              name="file"
              type="file"
              accept={FILE_TYPES.map((type) => `.${type}`).join(",")}
              hint={FILE_RULE}
            />
            <Button type="submit" loading={saving} className="w-full">
              Turn in
            </Button>
          </form>
        )
      )}
    </div>
  );
}

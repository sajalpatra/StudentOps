"use client";

// The students who registered for one drive, and what was decided.

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Select } from "@/components/ui/field";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";

type Applicant = {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  semester: number;
  result: "SHORTLISTED" | "SELECTED" | "REJECTED" | null;
};

export default function Applicants({ placementId }: { placementId: string }) {
  const url = `/api/admin/placements/${placementId}/registrations`;
  const { data, error, loading, reload } = useApi<{ students: Applicant[] }>(
    url,
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");

  async function decide(studentId: string, result: string) {
    setSavingId(studentId);
    setSaveError("");
    try {
      await apiFetch(`${url}/${studentId}`, {
        method: "PUT",
        body: { result: result || null },
      });
      reload();
    } catch (failure) {
      setSaveError(errorMessage(failure));
    } finally {
      setSavingId(null);
    }
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Spinner />;
  if (data.students.length === 0) {
    return <EmptyState title="No one has registered yet" />;
  }

  return (
    <>
      {saveError && <Alert tone="error">{saveError}</Alert>}
      <ul className="divide-y divide-slate-100">
        {data.students.map((student) => (
          <li
            key={student.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">
                {student.name}
              </p>
              <p className="break-words text-xs text-slate-500">
                {student.rollNumber}, {student.department}, semester{" "}
                {student.semester}
              </p>
              <a
                href={`mailto:${student.email}`}
                className="break-all text-xs text-brand-600 hover:underline"
              >
                {student.email}
              </a>
            </div>
            <div className="sm:w-44">
              <Select
                label="Result"
                aria-label={`Result for ${student.name}`}
                value={student.result ?? ""}
                disabled={savingId !== null || loading}
                onChange={(event) => decide(student.id, event.target.value)}
              >
                <option value="">Not decided</option>
                <option value="SHORTLISTED">Shortlisted</option>
                <option value="SELECTED">Selected</option>
                <option value="REJECTED">Not selected</option>
              </Select>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

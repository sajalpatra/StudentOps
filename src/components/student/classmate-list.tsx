"use client";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";

type Classmate = { name: string; subjects: string[] };

export default function ClassmateList() {
  const { data, error, loading, reload } = useApi<{
    classmates: Classmate[];
  }>("/api/student/classmates");

  return (
    <>
      <PageHeader
        title="Classmates"
        description="Students who share a subject with you. Contact details and academic records stay private."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading classmates..." />}

      {data && (
        <Card>
          {data.classmates.length === 0 ? (
            <EmptyState
              title="No classmates yet"
              message="They appear once you are enrolled in subjects."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.classmates.map((classmate, index) => (
                <li key={index} className="py-3 first:pt-0 last:pb-0">
                  <p className="break-words text-sm font-semibold text-slate-900">
                    {classmate.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {classmate.subjects.join(", ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}

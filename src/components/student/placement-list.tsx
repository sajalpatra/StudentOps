"use client";

import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import type { PlacementItem } from "./types";

export default function PlacementList() {
  const { data, error, loading, reload } = useApi<{
    placements: PlacementItem[];
    semester: number;
  }>("/api/student/placements");

  return (
    <>
      <PageHeader
        title="Placements"
        description="Openings for your department."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading placements..." />}

      {data &&
        (data.placements.length === 0 ? (
          <Card>
            <EmptyState
              title="No placements yet"
              message="New openings will appear here."
            />
          </Card>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {data.placements.map((placement) => (
              <li key={placement.id} className="flex">
                <Card className="flex w-full flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="break-words text-base font-bold text-slate-900">
                        {placement.company}
                      </h2>
                      <p className="mt-1 break-words text-sm text-slate-600">
                        {placement.role}
                      </p>
                    </div>
                    <Badge tone={placement.closed ? "neutral" : "green"}>
                      {placement.closed ? "Deadline passed" : "Open"}
                    </Badge>
                  </div>

                  <p className="mt-3 whitespace-pre-line break-words text-sm text-slate-600">
                    {placement.description}
                  </p>
                  {placement.eligibility && (
                    <p className="mt-3 whitespace-pre-line break-words text-sm text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Eligibility:{" "}
                      </span>
                      {placement.eligibility}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge tone={placement.closed ? "neutral" : "amber"}>
                      Apply by {formatDate(placement.deadline)}
                    </Badge>
                    <Badge>
                      {placement.departmentCodes.length === 0
                        ? "All departments"
                        : placement.departmentCodes.join(", ")}
                    </Badge>
                    {placement.minSemester !== null && (
                      <Badge
                        tone={placement.semesterEligible ? "indigo" : "red"}
                      >
                        Semester {placement.minSemester} and above
                      </Badge>
                    )}
                  </div>

                  <div className="mt-auto pt-4">
                    {placement.closed ? (
                      <p className="text-xs text-slate-500">
                        Applications are closed.
                      </p>
                    ) : !placement.semesterEligible ? (
                      <p className="text-xs font-medium text-rose-600">
                        Not eligible yet: you are in semester {data.semester}.
                      </p>
                    ) : placement.applyUrl ? (
                      <a
                        href={placement.applyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClasses("primary", "sm")}
                      >
                        Apply
                        <span className="sr-only">
                          {" "}
                          to {placement.company} (opens in a new tab)
                        </span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No online application link. Ask the placement cell.
                      </p>
                    )}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ))}
    </>
  );
}

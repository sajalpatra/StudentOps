"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { Stagger } from "@/components/ui/motion";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import type { ApplicationStatus, PlacementItem } from "./types";

const STATUSES: [ApplicationStatus, string][] = [
  ["INTERESTED", "Interested"],
  ["APPLIED", "Applied"],
  ["INTERVIEW", "Interview"],
  ["OFFER", "Offer"],
  ["REJECTED", "Not selected"],
];

export default function PlacementList() {
  const { data, error, loading, reload } = useApi<{
    placements: PlacementItem[];
    semester: number;
  }>("/api/student/placements");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState("");

  async function register(id: string, method: "PUT" | "DELETE") {
    setSavingId(id);
    setSaveError("");
    try {
      await apiFetch(`/api/student/placements/${id}/registration`, { method });
      reload();
    } catch (failure) {
      setSaveError(errorMessage(failure));
    } finally {
      setSavingId(null);
    }
  }

  async function track(id: string, status: string) {
    setSavingId(id);
    setSaveError("");
    try {
      await apiFetch(`/api/student/placements/${id}/application`, {
        method: status ? "PUT" : "DELETE",
        body: status ? { status } : undefined,
      });
      reload();
    } catch (failure) {
      setSaveError(errorMessage(failure));
    } finally {
      setSavingId(null);
    }
  }

  const count = (status: ApplicationStatus) =>
    data?.placements.filter((item) => item.applicationStatus === status)
      .length ?? 0;

  return (
    <>
      <PageHeader
        title="Placements"
        description="Drives for your department. My status is private; registering shares your details with the placement cell."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading placements..." />}
      {saveError && (
        <Alert tone="error" onDismiss={() => setSaveError("")}>
          {saveError}
        </Alert>
      )}

      {data && data.placements.length > 0 && (
        <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Interested" value={count("INTERESTED")} />
          <StatCard label="Applied" value={count("APPLIED")} />
          <StatCard label="Interview" value={count("INTERVIEW")} />
          <StatCard label="Offer" value={count("OFFER")} />
        </Stagger>
      )}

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
                      <h2 className="break-words text-base font-semibold text-slate-900">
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
                        tone={placement.semesterEligible ? "brand" : "red"}
                      >
                        Semester {placement.minSemester} and above
                      </Badge>
                    )}
                  </div>

                  <div className="mt-auto space-y-3 pt-4">
                    <Select
                      label="My status"
                      value={placement.applicationStatus ?? ""}
                      disabled={savingId === placement.id}
                      onChange={(event) =>
                        track(placement.id, event.target.value)
                      }
                    >
                      <option value="" disabled={placement.registered}>
                        Not tracking
                      </option>
                      {STATUSES.map(([value, label]) => (
                        <option
                          key={value}
                          value={value}
                          disabled={
                            !placement.semesterEligible &&
                            value !== "INTERESTED"
                          }
                        >
                          {label}
                        </option>
                      ))}
                    </Select>
                    {placement.result ? (
                      <Alert
                        tone={
                          placement.result === "REJECTED" ? "info" : "success"
                        }
                      >
                        Placement cell:{" "}
                        {placement.result === "SELECTED"
                          ? "you are selected."
                          : placement.result === "SHORTLISTED"
                            ? "you are shortlisted."
                            : "you were not selected."}
                      </Alert>
                    ) : placement.registered ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-700">
                          Registered with the placement cell.
                        </p>
                        {!placement.closed && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={savingId === placement.id}
                            onClick={() => register(placement.id, "DELETE")}
                          >
                            Withdraw
                          </Button>
                        )}
                      </div>
                    ) : (
                      !placement.closed &&
                      placement.semesterEligible && (
                        <div className="space-y-1.5">
                          <Button
                            size="sm"
                            disabled={savingId === placement.id}
                            onClick={() => register(placement.id, "PUT")}
                          >
                            Register for drive
                          </Button>
                          <p className="text-xs text-slate-500">
                            Shares your name, roll number, department, semester
                            and email with the placement cell.
                          </p>
                        </div>
                      )
                    )}

                    {placement.closed ? (
                      <p className="text-xs text-slate-500">
                        Applications are closed.
                      </p>
                    ) : !placement.semesterEligible ? (
                      <p className="text-xs font-medium text-rose-600">
                        Not eligible yet: you are in semester {data.semester}.
                      </p>
                    ) : (
                      placement.applyUrl && (
                        <a
                          href={placement.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonClasses("secondary", "sm")}
                        >
                          Company website
                          <span className="sr-only">
                            {" "}
                            to {placement.company} (opens in a new tab)
                          </span>
                        </a>
                      )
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

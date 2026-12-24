"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { ATTENDANCE_TARGET } from "@/lib/attendance";
import { useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import AttendanceOverview, { classesText } from "./attendance-overview";
import { ATTENDANCE_STATUS } from "./status";
import type { AttendanceData } from "./types";

const PAGE_SIZE = 20;

export default function AttendanceView() {
  const { data, error, loading, reload } = useApi<AttendanceData>(
    "/api/student/attendance",
  );
  const [subjectId, setSubjectId] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);

  const history =
    data?.history.filter(
      (row) => subjectId === "" || row.subjectId === subjectId,
    ) ?? [];
  const low = data?.subjects.filter((subject) => subject.classesNeeded > 0);

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Your record, subject by subject and class by class."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading attendance..." />}

      {data && (
        <>
          {low && low.length > 0 && (
            <Alert tone="error">
              <strong>
                You are below {ATTENDANCE_TARGET}% in {low.length}{" "}
                {low.length === 1 ? "subject" : "subjects"}.
              </strong>
              <ul className="mt-1 list-disc pl-5">
                {low.map((subject) => (
                  <li key={subject.id}>
                    {subject.name}: attend the next{" "}
                    {classesText(subject.classesNeeded)} in a row.
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard
              label="Overall"
              value={
                data.overall.total === 0 ? "-" : `${data.overall.percentage}%`
              }
              hint={
                data.overall.total === 0
                  ? "No classes recorded yet"
                  : data.overall.classesNeeded > 0
                    ? `${classesText(data.overall.classesNeeded)} needed for ${ATTENDANCE_TARGET}%`
                    : `${data.overall.total} classes recorded`
              }
              icon="◷"
              tone={data.overall.classesNeeded > 0 ? "red" : "indigo"}
            />
            <StatCard
              label="Present"
              value={data.overall.present}
              icon="✓"
              tone="green"
            />
            <StatCard
              label="Absent"
              value={data.overall.absent}
              icon="×"
              tone="red"
            />
            <StatCard
              label="Late"
              value={data.overall.late}
              icon="!"
              tone="amber"
            />
          </div>

          <AttendanceOverview subjects={data.subjects} />

          <Card title="Class history" subtitle="Newest first.">
            {data.history.length === 0 ? (
              <EmptyState
                title="No classes recorded yet"
                message="Each class appears here after your teacher marks it."
              />
            ) : (
              <>
                <div className="mb-4 max-w-sm">
                  <Select
                    label="Subject"
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.target.value);
                      setShown(PAGE_SIZE);
                    }}
                  >
                    <option value="">All subjects</option>
                    {data.subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.code} - {subject.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <Table
                  caption="Class history"
                  rows={history.slice(0, shown)}
                  rowKey={(row) => row.id}
                  empty={<EmptyState title="No classes for this subject yet" />}
                  columns={[
                    { header: "Date", cell: (row) => formatDate(row.date) },
                    { header: "Period", cell: (row) => row.period },
                    {
                      header: "Subject",
                      cell: (row) => `${row.subjectCode} - ${row.subjectName}`,
                    },
                    {
                      header: "Status",
                      cell: (row) => (
                        <Badge tone={ATTENDANCE_STATUS[row.status].tone}>
                          {ATTENDANCE_STATUS[row.status].label}
                        </Badge>
                      ),
                    },
                  ]}
                />

                {history.length > shown && (
                  <div className="mt-4 flex justify-center">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShown(shown + PAGE_SIZE)}
                    >
                      Show more ({history.length - shown} left)
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        </>
      )}
    </>
  );
}

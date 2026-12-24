"use client";

import { useState } from "react";
import SubjectSelect from "@/components/teacher/subject-select";
import type {
  StudentRow,
  StudentsResponse,
  SubjectOption,
} from "@/components/teacher/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { ATTENDANCE_TARGET, isBelowTarget } from "@/lib/attendance";
import { useApi } from "@/lib/client-api";

function AttendanceBadge({ attendance }: Pick<StudentRow, "attendance">) {
  if (attendance.total === 0) return <Badge>No classes yet</Badge>;

  const below = isBelowTarget(attendance.present, attendance.total);

  return (
    <>
      <Badge tone={below ? "red" : "green"}>{attendance.percentage}%</Badge>
      <span className="ml-2 text-xs text-slate-500">
        {attendance.present}/{attendance.total}
        {below && `, below ${ATTENDANCE_TARGET}%`}
      </span>
    </>
  );
}

export default function StudentsView({
  subjects,
  initialSubjectId,
}: {
  subjects: SubjectOption[];
  initialSubjectId: string;
}) {
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [search, setSearch] = useState("");
  const { data, error, loading, reload } = useApi<StudentsResponse>(
    `/api/teacher/students?${new URLSearchParams({ subjectId })}`,
  );

  const term = search.trim().toLowerCase();
  const rows = (data?.students ?? []).filter((student) =>
    `${student.rollNumber} ${student.name}`.toLowerCase().includes(term),
  );

  return (
    <Card>
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <SubjectSelect
          subjects={subjects}
          value={subjectId}
          onChange={setSubjectId}
        />
        <Input
          label="Search"
          type="search"
          placeholder="Name or roll number"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading students..." />}

      {data && (
        <Table
          caption="Enrolled students"
          rows={rows}
          rowKey={(row) => row.id}
          empty={
            <EmptyState
              title={
                term ? "No student matches your search" : "No students enrolled"
              }
              message={
                term
                  ? undefined
                  : "An administrator enrolls students in subjects."
              }
            />
          }
          columns={[
            { header: "Roll no.", cell: (row) => row.rollNumber },
            {
              header: "Student",
              cell: (row) => (
                <>
                  <span className="block font-semibold text-slate-900">
                    {row.name}
                  </span>
                  <span className="block break-all text-xs text-slate-500">
                    {row.email}
                  </span>
                </>
              ),
            },
            {
              header: "Semester",
              cell: (row) => `${row.semester} (${row.batch})`,
            },
            {
              header: "Attendance",
              cell: (row) => <AttendanceBadge attendance={row.attendance} />,
            },
            {
              header: "Assignments done",
              cell: (row) =>
                data.totalAssignments === 0
                  ? "None set"
                  : `${row.completedAssignments} of ${data.totalAssignments}`,
            },
          ]}
        />
      )}
    </Card>
  );
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import { SEMESTERS } from "@/components/admin/options";
import type {
  Academics,
  Enrollment,
  StudentPage,
} from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, errorMessage, useApi } from "@/lib/client-api";

type Data = {
  subject: { id: string; code: string; name: string };
  enrollments: Enrollment[];
};

type Message = { tone: "success" | "error"; text: string };

export default function EnrollmentManager({
  subjectId,
}: {
  subjectId: string;
}) {
  const base = `/api/admin/subjects/${encodeURIComponent(subjectId)}/enrollments`;
  const { data, error, loading, reload } = useApi<Data>(base);
  const academics = useApi<Academics>("/api/admin/academics");

  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("1");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState("");
  const [removing, setRemoving] = useState<Enrollment | null>(null);
  const [removingGroup, setRemovingGroup] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const results = useApi<StudentPage>(
    term
      ? `/api/admin/students?${new URLSearchParams({ search: term, status: "active", notInSubject: subjectId })}`
      : null,
  );
  const group = { department, semester: Number(semester) };
  const groupName = `${department}, semester ${semester}`;

  function refresh(text: string) {
    setMessage({ tone: "success", text });
    reload();
    if (term) results.reload();
  }

  // `key` marks which button shows the spinner.
  async function add(key: string, body: object) {
    setBusy(key);
    setMessage(null);

    try {
      const result = await apiFetch<{ matched: number; added: number }>(base, {
        method: "POST",
        body,
      });
      refresh(
        result.matched === 0
          ? "No active students match that department and semester."
          : `${result.added} enrolled, ${result.matched - result.added} already were.`,
      );
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
    } finally {
      setBusy("");
    }
  }

  async function removeOne(enrollment: Enrollment) {
    await apiFetch(`${base}/${enrollment.id}`, { method: "DELETE" });
    refresh(`${enrollment.student.user.name} was removed.`);
  }

  async function removeGroup() {
    const result = await apiFetch<{ removed: number }>(base, {
      method: "DELETE",
      body: group,
    });
    refresh(`${result.removed} removed.`);
  }

  function enrollGroup(event: FormEvent) {
    event.preventDefault();
    add("group", group);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setTerm(search.trim());
  }

  return (
    <>
      <PageHeader
        title={
          data ? `${data.subject.code}: ${data.subject.name}` : "Enrollments"
        }
        description="Choose which students take this subject."
        actions={
          <Link
            href="/admin/subjects"
            className={buttonClasses("secondary", "md")}
          >
            Back to subjects
          </Link>
        }
      />

      {message && (
        <Alert tone={message.tone} onDismiss={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="By department and semester"
              subtitle="Add or remove a whole class. Nobody is enrolled twice."
            >
              {academics.error && (
                <ErrorState
                  message={academics.error}
                  onRetry={academics.reload}
                />
              )}
              <form onSubmit={enrollGroup} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Department"
                    required
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {academics.data?.departments.map((item) => (
                      <option key={item.id}>{item.code}</option>
                    ))}
                  </Select>
                  <Select
                    label="Semester"
                    value={semester}
                    onChange={(event) => setSemester(event.target.value)}
                  >
                    {SEMESTERS.map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </Select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" loading={busy === "group"}>
                    Enroll all
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!department}
                    onClick={() => setRemovingGroup(true)}
                  >
                    Remove all
                  </Button>
                </div>
              </form>
            </Card>

            <Card
              title="One student"
              subtitle="Search active students who are not enrolled yet."
            >
              <form onSubmit={submitSearch} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    label="Name, email or roll number"
                    type="search"
                    required
                    maxLength={100}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Button type="submit" variant="secondary">
                  Search
                </Button>
              </form>

              <div className="mt-4">
                {results.error && (
                  <ErrorState
                    message={results.error}
                    onRetry={results.reload}
                  />
                )}
                {results.loading && !results.data && <Spinner />}
                {results.data && results.data.students.length === 0 && (
                  <EmptyState title="No matching students" />
                )}
                <ul className="divide-y divide-slate-100">
                  {results.data?.students.map((student) => (
                    <li
                      key={student.id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {student.user.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {student.rollNumber} · {student.department} · Semester{" "}
                          {student.semester}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        loading={busy === student.id}
                        disabled={busy !== ""}
                        onClick={() =>
                          add(student.id, { studentId: student.id })
                        }
                      >
                        Add
                      </Button>
                    </li>
                  ))}
                </ul>
                {results.data && results.data.total > results.data.pageSize && (
                  <p className="mt-2 text-xs text-slate-500">
                    Showing the first {results.data.pageSize} of{" "}
                    {results.data.total}. Search more precisely.
                  </p>
                )}
              </div>
            </Card>
          </div>

          <Card title={`Enrolled students (${data.enrollments.length})`}>
            <Table
              caption="Enrolled students"
              rows={data.enrollments}
              rowKey={(row) => row.id}
              empty={<EmptyState title="Nobody is enrolled yet" />}
              columns={[
                {
                  header: "Student",
                  cell: (row) => (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {row.student.user.name}
                      {!row.student.user.isActive && (
                        <Badge tone="red">Deactivated</Badge>
                      )}
                    </span>
                  ),
                },
                { header: "Roll no.", cell: (row) => row.student.rollNumber },
                { header: "Department", cell: (row) => row.student.department },
                { header: "Semester", cell: (row) => row.student.semester },
                {
                  header: "Actions",
                  cell: (row) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRemoving(row)}
                    >
                      Remove
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </>
      )}

      {removing && (
        <ConfirmAction
          title="Remove from subject?"
          message={`${removing.student.user.name} will no longer see this subject. Attendance already recorded is kept.`}
          confirmLabel="Remove"
          onConfirm={() => removeOne(removing)}
          onClose={() => setRemoving(null)}
        />
      )}
      {removingGroup && (
        <ConfirmAction
          title="Remove a whole class?"
          message={`Every enrolled student of ${groupName} will be removed from this subject. Attendance already recorded is kept.`}
          confirmLabel="Remove all"
          onConfirm={removeGroup}
          onClose={() => setRemovingGroup(false)}
        />
      )}
    </>
  );
}

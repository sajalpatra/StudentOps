"use client";

import Link from "next/link";
import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import type { Subject, Teacher } from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, useApi } from "@/lib/client-api";

export default function SubjectManager() {
  const { data, error, loading, reload } = useApi<{ subjects: Subject[] }>(
    "/api/admin/subjects",
  );
  const teachers = useApi<{ teachers: Teacher[] }>("/api/admin/teachers");

  const [editing, setEditing] = useState<Subject | "new" | null>(null);
  const [deleting, setDeleting] = useState<Subject | null>(null);
  const [notice, setNotice] = useState("");

  const current = editing === "new" ? null : editing;
  // Only active teachers can be chosen, plus whoever teaches it already.
  const choices = (teachers.data?.teachers ?? []).filter(
    (teacher) => teacher.user.isActive || teacher.id === current?.teacherId,
  );

  async function save(form: FormData) {
    const body = {
      code: text(form, "code"),
      name: text(form, "name"),
      credits: Number(text(form, "credits")),
      teacherId: text(form, "teacherId") || null,
    };

    await apiFetch(
      current ? `/api/admin/subjects/${current.id}` : "/api/admin/subjects",
      { method: current ? "PATCH" : "POST", body },
    );
    setNotice(`${body.name} was ${current ? "updated" : "created"}.`);
    setEditing(null);
    reload();
  }

  async function remove(subject: Subject) {
    await apiFetch(`/api/admin/subjects/${subject.id}`, { method: "DELETE" });
    setNotice(`${subject.name} was deleted.`);
    reload();
  }

  return (
    <>
      <PageHeader
        title="Subjects"
        description="Create subjects, assign teachers and manage enrollments."
        actions={
          <Button disabled={!teachers.data} onClick={() => setEditing("new")}>
            Add subject
          </Button>
        }
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {teachers.error && (
        <ErrorState message={teachers.error} onRetry={teachers.reload} />
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <Card>
          <Table
            caption="Subjects"
            rows={data.subjects}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title="No subjects yet"
                message="Add a subject, then enrol students in it."
              />
            }
            columns={[
              {
                header: "Subject",
                cell: (row) => (
                  <>
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.code}</p>
                  </>
                ),
              },
              { header: "Credits", cell: (row) => row.credits },
              {
                header: "Teacher",
                cell: (row) =>
                  row.teacher ? (
                    row.teacher.user.name
                  ) : (
                    <Badge tone="amber">Unassigned</Badge>
                  ),
              },
              { header: "Students", cell: (row) => row._count.enrollments },
              {
                header: "Actions",
                cell: (row) => (
                  <div className="flex flex-wrap items-center justify-end gap-1 md:justify-start">
                    <Link
                      href={`/admin/subjects/${row.id}`}
                      className={buttonClasses("secondary", "sm")}
                    >
                      Enrollments
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!teachers.data}
                      onClick={() => setEditing(row)}
                    >
                      Edit
                    </Button>
                    {row._count.sessions + row._count.assignments === 0 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleting(row)}
                      >
                        Delete
                      </Button>
                    ) : (
                      <span
                        className="px-2 text-xs text-slate-500"
                        title="It has attendance or assignments, so it cannot be deleted."
                      >
                        In use
                      </span>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      {editing && (
        <FormModal
          title={current ? `Edit ${current.code}` : "Add subject"}
          submitLabel={current ? "Save" : "Add subject"}
          onClose={() => setEditing(null)}
          onSubmit={save}
        >
          {(errors) => (
            <>
              <Input
                label="Code"
                name="code"
                required
                maxLength={15}
                placeholder="CS701"
                defaultValue={current?.code}
                error={errors.code?.[0]}
              />
              <Input
                label="Name"
                name="name"
                required
                minLength={2}
                maxLength={120}
                defaultValue={current?.name}
                error={errors.name?.[0]}
              />
              <Input
                label="Credits"
                name="credits"
                type="number"
                required
                min={1}
                max={10}
                defaultValue={current?.credits ?? 3}
                error={errors.credits?.[0]}
              />
              <Select
                label="Teacher"
                name="teacherId"
                defaultValue={current?.teacherId ?? ""}
                error={errors.teacherId?.[0]}
              >
                <option value="">Unassigned</option>
                {choices.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.user.name} ({teacher.employeeId})
                    {teacher.user.isActive ? "" : " - deactivated"}
                  </option>
                ))}
              </Select>
            </>
          )}
        </FormModal>
      )}

      {deleting && (
        <ConfirmAction
          title="Delete subject?"
          message={`"${deleting.name}" and its ${deleting._count.enrollments} enrollment(s) will be removed. This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

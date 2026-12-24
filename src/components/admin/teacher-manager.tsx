"use client";

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import ResetPassword from "@/components/admin/reset-password";
import { withCurrent } from "@/components/admin/options";
import type { Academics, Teacher } from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, useApi } from "@/lib/client-api";

export default function TeacherManager() {
  const { data, error, loading, reload } = useApi<{ teachers: Teacher[] }>(
    "/api/admin/teachers",
  );
  const academics = useApi<Academics>("/api/admin/academics");
  const departments = academics.data?.departments.map((d) => d.code) ?? [];

  const [search, setSearch] = useState("");
  // "new" opens an empty form; a teacher opens it for editing.
  const [editing, setEditing] = useState<Teacher | "new" | null>(null);
  const [toggling, setToggling] = useState<Teacher | null>(null);
  const [resetting, setResetting] = useState<Teacher | null>(null);
  const [notice, setNotice] = useState("");

  const current = editing === "new" ? null : editing;
  const term = search.trim().toLowerCase();
  const rows = (data?.teachers ?? []).filter((teacher) =>
    [teacher.user.name, teacher.user.email, teacher.employeeId].some((value) =>
      value.toLowerCase().includes(term),
    ),
  );

  async function save(form: FormData) {
    const body = {
      name: text(form, "name"),
      email: text(form, "email"),
      employeeId: text(form, "employeeId"),
      department: text(form, "department"),
    };

    if (current) {
      await apiFetch(`/api/admin/teachers/${current.id}`, {
        method: "PATCH",
        body,
      });
      setNotice(`${body.name} was updated.`);
    } else {
      await apiFetch("/api/admin/teachers", {
        method: "POST",
        body: { ...body, password: text(form, "password") },
      });
      setNotice(
        `${body.name} was added. Share the temporary password with them privately.`,
      );
    }

    setEditing(null);
    reload();
  }

  async function setActive(teacher: Teacher, isActive: boolean) {
    await apiFetch(`/api/admin/teachers/${teacher.id}`, {
      method: "PATCH",
      body: { isActive },
    });
    setNotice(
      `${teacher.user.name} was ${isActive ? "reactivated" : "deactivated"}.`,
    );
    reload();
  }

  return (
    <>
      <PageHeader
        title="Teachers"
        description="Add teachers and control their access."
        actions={
          <Button disabled={!academics.data} onClick={() => setEditing("new")}>
            Add teacher
          </Button>
        }
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {academics.error && (
        <ErrorState message={academics.error} onRetry={academics.reload} />
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <Card>
          <div className="mb-4 max-w-md">
            <Input
              label="Search"
              type="search"
              placeholder="Name, email or employee ID"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Table
            caption="Teachers"
            rows={rows}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title={term ? "No teachers match" : "No teachers yet"}
                message={
                  term
                    ? "Try a different search."
                    : "Add the first teacher to assign subjects."
                }
              />
            }
            columns={[
              {
                header: "Teacher",
                cell: (row) => (
                  <>
                    <p className="font-semibold text-slate-900">
                      {row.user.name}
                    </p>
                    <p className="text-xs text-slate-500">{row.user.email}</p>
                  </>
                ),
              },
              { header: "Employee ID", cell: (row) => row.employeeId },
              { header: "Department", cell: (row) => row.department },
              { header: "Subjects", cell: (row) => row._count.subjects },
              {
                header: "Status",
                cell: (row) =>
                  row.user.isActive ? (
                    <Badge tone="green">Active</Badge>
                  ) : (
                    <Badge tone="red">Deactivated</Badge>
                  ),
              },
              {
                header: "Actions",
                cell: (row) => (
                  <div className="flex flex-wrap justify-end gap-1 md:justify-start">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!academics.data}
                      onClick={() => setEditing(row)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setResetting(row)}
                    >
                      Reset password
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setToggling(row)}
                    >
                      {row.user.isActive ? "Deactivate" : "Reactivate"}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      {editing && (
        <FormModal
          title={current ? `Edit ${current.user.name}` : "Add teacher"}
          submitLabel={current ? "Save" : "Add teacher"}
          onClose={() => setEditing(null)}
          onSubmit={save}
        >
          {(errors) => (
            <>
              <Input
                label="Full name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={current?.user.name}
                error={errors.name?.[0]}
              />
              <Input
                label="Email"
                name="email"
                type="email"
                required
                maxLength={254}
                defaultValue={current?.user.email}
                error={errors.email?.[0]}
              />
              <Input
                label="Employee ID"
                name="employeeId"
                required
                maxLength={30}
                defaultValue={current?.employeeId}
                error={errors.employeeId?.[0]}
              />
              <Select
                label="Department"
                name="department"
                required
                defaultValue={current?.department ?? ""}
                error={errors.department?.[0]}
              >
                <option value="" disabled>
                  Choose a department
                </option>
                {withCurrent(departments, current?.department).map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </Select>
              {!current && (
                <Input
                  label="Temporary password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  hint="At least 8 characters. They can change it on their Overview page."
                  error={errors.password?.[0]}
                />
              )}
            </>
          )}
        </FormModal>
      )}

      {resetting && (
        <ResetPassword
          name={resetting.user.name}
          url={`/api/admin/teachers/${resetting.id}/password`}
          onClose={() => setResetting(null)}
          onDone={(message) => {
            setResetting(null);
            setNotice(message);
          }}
        />
      )}

      {toggling && (
        <ConfirmAction
          title={
            toggling.user.isActive
              ? "Deactivate teacher?"
              : "Reactivate teacher?"
          }
          message={
            toggling.user.isActive
              ? `${toggling.user.name} will be signed out and cannot use StudentOps. Records are kept, and their subjects stay assigned until you change them.`
              : `${toggling.user.name} will be able to sign in again.`
          }
          confirmLabel={toggling.user.isActive ? "Deactivate" : "Reactivate"}
          danger={toggling.user.isActive}
          onConfirm={() => setActive(toggling, !toggling.user.isActive)}
          onClose={() => setToggling(null)}
        />
      )}
    </>
  );
}

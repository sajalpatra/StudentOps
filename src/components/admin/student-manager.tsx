"use client";

import { useState, type FormEvent } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import ResetPassword from "@/components/admin/reset-password";
import { SEMESTERS, withCurrent } from "@/components/admin/options";
import type { Academics, Student, StudentPage } from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, useApi } from "@/lib/client-api";

const NO_FILTERS = {
  search: "",
  department: "",
  batch: "",
  semester: "",
  status: "",
};

export default function StudentManager() {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Student | null>(null);
  const [toggling, setToggling] = useState<Student | null>(null);
  const [resetting, setResetting] = useState<Student | null>(null);
  const [notice, setNotice] = useState("");

  const query = new URLSearchParams({ page: String(page) });
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value);
  }

  const { data, error, loading, reload } = useApi<StudentPage>(
    `/api/admin/students?${query}`,
  );
  const academics = useApi<Academics>("/api/admin/academics");
  const departments = academics.data?.departments.map((d) => d.code) ?? [];
  const batches = academics.data?.batches.map((b) => b.name) ?? [];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  function filter(change: Partial<typeof NO_FILTERS>) {
    setFilters((current) => ({ ...current, ...change }));
    setPage(1);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    filter({ search: search.trim() });
  }

  async function save(student: Student, form: FormData) {
    await apiFetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      body: {
        department: text(form, "department"),
        batch: text(form, "batch"),
        semester: Number(text(form, "semester")),
      },
    });
    setEditing(null);
    setNotice(`${student.user.name} was updated.`);
    reload();
  }

  async function setActive(student: Student, isActive: boolean) {
    await apiFetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      body: { isActive },
    });
    setNotice(
      `${student.user.name} was ${isActive ? "reactivated" : "deactivated"}.`,
    );
    reload();
  }

  return (
    <>
      <PageHeader
        title="Students"
        description="Search, update academic details and control access."
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {academics.error && (
        <ErrorState message={academics.error} onRetry={academics.reload} />
      )}

      <Card>
        <form onSubmit={submitSearch} className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input
              label="Search"
              type="search"
              placeholder="Name, email or roll number"
              maxLength={100}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <Button type="submit">Search</Button>
        </form>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Select
            label="Department"
            value={filters.department}
            onChange={(event) => filter({ department: event.target.value })}
          >
            <option value="">All</option>
            {departments.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </Select>
          <Select
            label="Batch"
            value={filters.batch}
            onChange={(event) => filter({ batch: event.target.value })}
          >
            <option value="">All</option>
            {batches.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
          <Select
            label="Semester"
            value={filters.semester}
            onChange={(event) => filter({ semester: event.target.value })}
          >
            <option value="">All</option>
            {SEMESTERS.map((semester) => (
              <option key={semester}>{semester}</option>
            ))}
          </Select>
          <Select
            label="Status"
            value={filters.status}
            onChange={(event) => filter({ status: event.target.value })}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </Select>
        </div>
      </Card>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <Card
          title={`${data.total} ${data.total === 1 ? "student" : "students"}`}
        >
          <Table
            caption="Students"
            rows={data.students}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                title="No students found"
                message="Try a different search or filter."
              />
            }
            columns={[
              {
                header: "Student",
                cell: (row) => (
                  <>
                    <p className="font-semibold text-slate-900">
                      {row.user.name}
                    </p>
                    <p className="text-xs text-slate-500">{row.user.email}</p>
                    <p className="text-xs text-slate-500">
                      Roll {row.rollNumber}
                    </p>
                  </>
                ),
              },
              {
                header: "Class",
                cell: (row) => (
                  <>
                    <p>
                      {row.department} · Sem {row.semester}
                    </p>
                    <p className="text-xs text-slate-500">{row.batch}</p>
                  </>
                ),
              },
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

          {(pages > 1 || page > 1) && (
            <nav
              aria-label="Pages"
              className="mt-4 flex items-center justify-between gap-3"
            >
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <p className="text-xs text-slate-500">
                Page {page} of {pages}
              </p>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </Card>
      )}

      {editing && (
        <FormModal
          title={`Edit ${editing.user.name}`}
          onClose={() => setEditing(null)}
          onSubmit={(form) => save(editing, form)}
        >
          {(errors) => (
            <>
              <Select
                label="Department"
                name="department"
                defaultValue={editing.department}
                error={errors.department?.[0]}
              >
                {withCurrent(departments, editing.department).map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </Select>
              <Select
                label="Batch"
                name="batch"
                defaultValue={editing.batch}
                error={errors.batch?.[0]}
              >
                {withCurrent(batches, editing.batch).map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </Select>
              <Select
                label="Semester"
                name="semester"
                defaultValue={editing.semester}
                error={errors.semester?.[0]}
              >
                {SEMESTERS.map((semester) => (
                  <option key={semester}>{semester}</option>
                ))}
              </Select>
            </>
          )}
        </FormModal>
      )}

      {resetting && (
        <ResetPassword
          name={resetting.user.name}
          url={`/api/admin/students/${resetting.id}/password`}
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
              ? "Deactivate student?"
              : "Reactivate student?"
          }
          message={
            toggling.user.isActive
              ? `${toggling.user.name} will be signed out and cannot use StudentOps. Academic records are kept.`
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

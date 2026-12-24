"use client";

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import type { Academics, Batch, Department } from "@/components/admin/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, useApi } from "@/lib/client-api";

type Deleting = { url: string; label: string };

const isUsed = (department: Department) =>
  department.students +
    department.teachers +
    department.notices +
    department.placements >
  0;

export default function AcademicsManager() {
  const { data, error, loading, reload } = useApi<Academics>(
    "/api/admin/academics",
  );
  const [department, setDepartment] = useState<Department | "new" | null>(null);
  const [batch, setBatch] = useState<Batch | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  const [notice, setNotice] = useState("");

  const currentDepartment = department === "new" ? null : department;
  const currentBatch = batch === "new" ? null : batch;

  function done(message: string) {
    setNotice(message);
    reload();
  }

  async function saveDepartment(form: FormData) {
    const name = text(form, "name");
    // A disabled input is not submitted, so a used code is left out.
    const code = text(form, "code") || undefined;

    await apiFetch(
      currentDepartment
        ? `/api/admin/departments/${currentDepartment.id}`
        : "/api/admin/departments",
      { method: currentDepartment ? "PATCH" : "POST", body: { name, code } },
    );
    setDepartment(null);
    done(`${name} was saved.`);
  }

  async function saveBatch(form: FormData) {
    const name = text(form, "name");

    await apiFetch(
      currentBatch
        ? `/api/admin/batches/${currentBatch.id}`
        : "/api/admin/batches",
      { method: currentBatch ? "PATCH" : "POST", body: { name } },
    );
    setBatch(null);
    done(`Batch ${name} was saved.`);
  }

  async function remove(target: Deleting) {
    await apiFetch(target.url, { method: "DELETE" });
    done(`${target.label} was deleted.`);
  }

  return (
    <>
      <PageHeader
        title="Academics"
        description="Departments and batches. Only unused ones can be deleted."
      />

      {notice && (
        <Alert tone="success" onDismiss={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}

      {data && (
        <>
          <Card
            title="Departments"
            actions={
              <Button size="sm" onClick={() => setDepartment("new")}>
                Add department
              </Button>
            }
          >
            <Table
              caption="Departments"
              rows={data.departments}
              rowKey={(row) => row.id}
              empty={<EmptyState title="No departments yet" />}
              columns={[
                {
                  header: "Code",
                  cell: (row) => (
                    <span className="font-semibold text-slate-900">
                      {row.code}
                    </span>
                  ),
                },
                { header: "Name", cell: (row) => row.name },
                { header: "Students", cell: (row) => row.students },
                { header: "Teachers", cell: (row) => row.teachers },
                { header: "Notices", cell: (row) => row.notices },
                { header: "Placements", cell: (row) => row.placements },
                {
                  header: "Actions",
                  cell: (row) => (
                    <div className="flex flex-wrap items-center justify-end gap-1 md:justify-start">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDepartment(row)}
                      >
                        Edit
                      </Button>
                      {isUsed(row) ? (
                        <span className="px-2 text-xs text-slate-500">
                          In use
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDeleting({
                              url: `/api/admin/departments/${row.id}`,
                              label: row.name,
                            })
                          }
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          </Card>

          <Card
            title="Batches"
            actions={
              <Button size="sm" onClick={() => setBatch("new")}>
                Add batch
              </Button>
            }
          >
            <Table
              caption="Batches"
              rows={data.batches}
              rowKey={(row) => row.id}
              empty={<EmptyState title="No batches yet" />}
              columns={[
                {
                  header: "Batch",
                  cell: (row) => (
                    <span className="font-semibold text-slate-900">
                      {row.name}
                    </span>
                  ),
                },
                { header: "Students", cell: (row) => row.students },
                {
                  header: "Actions",
                  cell: (row) => (
                    <div className="flex flex-wrap items-center justify-end gap-1 md:justify-start">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setBatch(row)}
                      >
                        Rename
                      </Button>
                      {row.students > 0 ? (
                        <span className="px-2 text-xs text-slate-500">
                          In use
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDeleting({
                              url: `/api/admin/batches/${row.id}`,
                              label: `Batch ${row.name}`,
                            })
                          }
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        </>
      )}

      {department && (
        <FormModal
          title={currentDepartment ? "Edit department" : "Add department"}
          onClose={() => setDepartment(null)}
          onSubmit={saveDepartment}
        >
          {(errors) => (
            <>
              <Input
                label="Code"
                name="code"
                required
                maxLength={10}
                placeholder="CSE"
                defaultValue={currentDepartment?.code}
                disabled={currentDepartment ? isUsed(currentDepartment) : false}
                hint={
                  currentDepartment && isUsed(currentDepartment)
                    ? "Fixed, because records already use it."
                    : undefined
                }
                error={errors.code?.[0]}
              />
              <Input
                label="Name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={currentDepartment?.name}
                error={errors.name?.[0]}
              />
            </>
          )}
        </FormModal>
      )}

      {batch && (
        <FormModal
          title={currentBatch ? "Rename batch" : "Add batch"}
          onClose={() => setBatch(null)}
          onSubmit={saveBatch}
        >
          {(errors) => (
            <Input
              label="Batch name"
              name="name"
              required
              minLength={2}
              maxLength={30}
              placeholder="2023-2027"
              defaultValue={currentBatch?.name}
              hint={
                currentBatch && currentBatch.students > 0
                  ? `${currentBatch.students} student(s) in this batch will get the new name.`
                  : undefined
              }
              error={errors.name?.[0]}
            />
          )}
        </FormModal>
      )}

      {deleting && (
        <ConfirmAction
          title="Delete?"
          message={`${deleting.label} will be removed. This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

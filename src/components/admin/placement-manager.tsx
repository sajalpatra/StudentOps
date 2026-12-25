"use client";

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import FormModal, { text } from "@/components/admin/form-modal";
import { SEMESTERS } from "@/components/admin/options";
import type { Placement } from "@/components/admin/types";
import Applicants from "@/components/placement/applicants";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { apiFetch, useApi } from "@/lib/client-api";
import { formatDate, isPastDay, toDateOnly } from "@/lib/dates";

export default function PlacementManager() {
  const { data, error, loading, reload } = useApi<{ placements: Placement[] }>(
    "/api/admin/placements",
  );
  const academics = useApi<{ departments: { code: string }[] }>("/api/meta");

  const [editing, setEditing] = useState<Placement | "new" | null>(null);
  const [deleting, setDeleting] = useState<Placement | null>(null);
  const [viewing, setViewing] = useState<Placement | null>(null);
  const [notice, setNotice] = useState("");
  const current = editing === "new" ? null : editing;

  async function save(form: FormData) {
    const minSemester = text(form, "minSemester");

    await apiFetch(
      current ? `/api/admin/placements/${current.id}` : "/api/admin/placements",
      {
        method: current ? "PATCH" : "POST",
        body: {
          company: text(form, "company"),
          role: text(form, "role"),
          description: text(form, "description"),
          eligibility: text(form, "eligibility").trim() || null,
          minSemester: minSemester ? Number(minSemester) : null,
          departmentCodes: form.getAll("departmentCodes"),
          deadline: text(form, "deadline"),
          applyUrl: text(form, "applyUrl").trim() || null,
        },
      },
    );
    setNotice(current ? "Placement updated." : "Placement published.");
    setEditing(null);
    reload();
  }

  async function remove(target: Placement) {
    await apiFetch(`/api/admin/placements/${target.id}`, { method: "DELETE" });
    setNotice("Placement deleted.");
    reload();
  }

  return (
    <>
      <PageHeader
        title="Placements"
        description="Placement drives, who may apply and who registered."
        actions={
          <Button disabled={!academics.data} onClick={() => setEditing("new")}>
            New placement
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

      {data && data.placements.length === 0 && (
        <EmptyState
          title="No placements yet"
          message="Published openings appear here."
        />
      )}

      {data?.placements.length === 100 && (
        <p className="text-xs text-slate-500">
          Showing the 100 with the latest deadlines.
        </p>
      )}

      {data?.placements.map((item) => (
        <Card key={item.id}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={isPastDay(item.deadline) ? "neutral" : "green"}>
              {isPastDay(item.deadline) ? "Closed" : "Open"}
            </Badge>
            <p className="text-xs text-slate-500">
              Apply by {formatDate(item.deadline)}
            </p>
          </div>
          <h2 className="mt-3 break-words text-base font-semibold text-slate-900">
            {item.company} · {item.role}
          </h2>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600">
            {item.description}
          </p>
          <dl className="mt-3 space-y-1 break-words text-xs text-slate-500">
            <div>
              <dt className="inline font-semibold">Departments: </dt>
              <dd className="inline">
                {item.departmentCodes.join(", ") || "All"}
              </dd>
            </div>
            {item.minSemester && (
              <div>
                <dt className="inline font-semibold">Minimum semester: </dt>
                <dd className="inline">{item.minSemester}</dd>
              </div>
            )}
            {item.eligibility && (
              <div>
                <dt className="inline font-semibold">Eligibility: </dt>
                <dd className="inline">{item.eligibility}</dd>
              </div>
            )}
          </dl>
          {Object.keys(item.tracking).length > 0 && (
            <p className="mt-3 text-xs font-medium text-slate-700">
              Students tracking it:{" "}
              {Object.entries(item.tracking)
                .map(([status, count]) => `${count} ${status.toLowerCase()}`)
                .join(", ")}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setViewing(item)}>
              Registered ({item.registered})
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={!academics.data}
              onClick={() => setEditing(item)}
            >
              Edit
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDeleting(item)}>
              Delete
            </Button>
            {item.applyUrl && (
              <a
                href={item.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2 text-xs font-semibold text-brand-600 hover:underline"
              >
                Application link
              </a>
            )}
          </div>
        </Card>
      ))}

      {editing && (
        <FormModal
          title={current ? "Edit placement" : "New placement"}
          submitLabel={current ? "Save" : "Publish"}
          onClose={() => setEditing(null)}
          onSubmit={save}
        >
          {(errors) => (
            <>
              <Input
                label="Company"
                name="company"
                required
                maxLength={120}
                defaultValue={current?.company}
                error={errors.company?.[0]}
              />
              <Input
                label="Job role"
                name="role"
                required
                maxLength={120}
                defaultValue={current?.role}
                error={errors.role?.[0]}
              />
              <Textarea
                label="Description"
                name="description"
                required
                maxLength={4000}
                defaultValue={current?.description}
                error={errors.description?.[0]}
              />
              <Textarea
                label="Eligibility (optional)"
                name="eligibility"
                rows={2}
                maxLength={500}
                defaultValue={current?.eligibility ?? ""}
                error={errors.eligibility?.[0]}
              />
              <Select
                label="Minimum semester"
                name="minSemester"
                defaultValue={current?.minSemester ?? ""}
                error={errors.minSemester?.[0]}
              >
                <option value="">Any</option>
                {SEMESTERS.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </Select>
              <fieldset>
                <legend className="text-sm font-semibold text-slate-700">
                  Departments
                </legend>
                <p className="mb-2 text-xs text-slate-500">
                  Tick none to open it to every department.
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {academics.data?.departments.map((department) => (
                    <Checkbox
                      key={department.code}
                      name="departmentCodes"
                      value={department.code}
                      label={department.code}
                      defaultChecked={current?.departmentCodes.includes(
                        department.code,
                      )}
                    />
                  ))}
                </div>
                {errors.departmentCodes && (
                  <p className="mt-1.5 text-xs text-rose-600">
                    {errors.departmentCodes[0]}
                  </p>
                )}
              </fieldset>
              <Input
                label="Deadline"
                name="deadline"
                type="date"
                required
                defaultValue={current ? toDateOnly(current.deadline) : ""}
                error={errors.deadline?.[0]}
              />
              <Input
                label="Application link (optional)"
                name="applyUrl"
                type="url"
                maxLength={500}
                placeholder="https://"
                defaultValue={current?.applyUrl ?? ""}
                error={errors.applyUrl?.[0]}
              />
            </>
          )}
        </FormModal>
      )}

      <Modal
        open={viewing !== null}
        onClose={() => {
          setViewing(null);
          reload();
        }}
        title={viewing ? `${viewing.company}: registered students` : ""}
      >
        {viewing && <Applicants placementId={viewing.id} />}
      </Modal>

      {deleting && deleting.registered === 0 && (
        <ConfirmAction
          title="Delete placement?"
          message={`"${deleting.company} - ${deleting.role}" will be removed, along with any notes students made while tracking it. This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}

      <Modal
        open={deleting !== null && deleting.registered > 0}
        onClose={() => setDeleting(null)}
        title="This drive cannot be deleted"
      >
        <p className="text-sm text-slate-600">
          {deleting?.registered} student(s) registered for it, and their
          registrations and results would be lost. To close it early, edit it and
          choose a deadline that has passed.
        </p>
      </Modal>
    </>
  );
}

"use client";

// Approving new teacher and placement officer accounts.

import { useState } from "react";
import ConfirmAction from "@/components/admin/confirm-action";
import ResetPassword from "@/components/admin/reset-password";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/states";
import { Table } from "@/components/ui/table";
import { apiFetch, useApi } from "@/lib/client-api";
import { formatDate } from "@/lib/dates";
import { ROLE_LABELS, type Role } from "@/lib/roles";

type Request = {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  emailVerifiedAt: string | null;
  teacher: { employeeId: string; department: string } | null;
};

type Officer = { id: string; name: string; email: string; isActive: boolean };

type Choice = { request: Request; action: "approve" | "reject" };

function Person({ name, email }: { name: string; email: string }) {
  return (
    <>
      <span className="block font-semibold text-slate-900">{name}</span>
      <span className="block break-all text-xs text-slate-500">{email}</span>
    </>
  );
}

export default function RequestManager() {
  const { data, error, loading, reload } = useApi<{
    requests: Request[];
    officers: Officer[];
  }>("/api/admin/requests");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [toggling, setToggling] = useState<Officer | null>(null);
  const [resetting, setResetting] = useState<Officer | null>(null);
  const [notice, setNotice] = useState("");

  async function decide({ request, action }: Choice) {
    await apiFetch(`/api/admin/requests/${request.id}`, {
      method: "PATCH",
      body: { action },
    });
    setNotice(
      action === "approve"
        ? request.emailVerifiedAt
          ? `${request.name} can now sign in.`
          : `${request.name} is approved, and can sign in after confirming their email.`
        : `The request from ${request.name} was rejected.`,
    );
    reload();
  }

  async function toggle(officer: Officer) {
    await apiFetch(`/api/admin/officers/${officer.id}`, {
      method: "PATCH",
      body: { isActive: !officer.isActive },
    });
    setNotice(
      `${officer.name} was ${officer.isActive ? "deactivated" : "reactivated"}.`,
    );
    reload();
  }

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Approve someone only when you know they are who they say: they will be able to see students' records."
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
          <Card>
            <Table
              caption="Waiting for approval"
              rows={data.requests}
              rowKey={(row) => row.id}
              empty={<EmptyState title="No requests waiting" />}
              columns={[
                {
                  header: "Name",
                  cell: (row) => (
                    <>
                      <Person name={row.name} email={row.email} />
                      {!row.emailVerifiedAt && (
                        <Badge tone="amber">Email not confirmed</Badge>
                      )}
                    </>
                  ),
                },
                {
                  header: "Account",
                  cell: (row) => (
                    <>
                      <span className="block">{ROLE_LABELS[row.role]}</span>
                      {row.teacher && (
                        <span className="block text-xs text-slate-500">
                          {row.teacher.employeeId}, {row.teacher.department}
                        </span>
                      )}
                    </>
                  ),
                },
                { header: "Asked on", cell: (row) => formatDate(row.createdAt) },
                {
                  header: "Actions",
                  cell: (row) => (
                    <div className="flex flex-wrap justify-end gap-1 md:justify-start">
                      <Button
                        size="sm"
                        onClick={() =>
                          setChoice({ request: row, action: "approve" })
                        }
                      >
                        Approve
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setChoice({ request: row, action: "reject" })
                        }
                      >
                        Reject
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          </Card>

          {data.officers.length > 0 && (
            <Card>
              <h2 className="mb-4 text-base font-semibold text-slate-900">
                Placement officers
              </h2>
              <Table
                caption="Placement officers"
                rows={data.officers}
                rowKey={(row) => row.id}
                empty={<EmptyState title="No placement officers" />}
                columns={[
                  {
                    header: "Name",
                    cell: (row) => <Person name={row.name} email={row.email} />,
                  },
                  {
                    header: "Status",
                    cell: (row) => (
                      <Badge tone={row.isActive ? "green" : "neutral"}>
                        {row.isActive ? "Active" : "Deactivated"}
                      </Badge>
                    ),
                  },
                  {
                    header: "Actions",
                    cell: (row) => (
                      <div className="flex flex-wrap justify-end gap-1 md:justify-start">
                        <Button
                          variant="secondary"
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
                          {row.isActive ? "Deactivate" : "Reactivate"}
                        </Button>
                      </div>
                    ),
                  },
                ]}
              />
            </Card>
          )}
        </>
      )}

      {choice && (
        <ConfirmAction
          title={
            choice.action === "approve" ? "Approve account?" : "Reject request?"
          }
          message={
            choice.action === "approve"
              ? `${choice.request.name} (${choice.request.email}) will get ${ROLE_LABELS[choice.request.role].toLowerCase()} access.`
              : `The request from ${choice.request.name} will be removed.`
          }
          confirmLabel={choice.action === "approve" ? "Approve" : "Reject"}
          danger={choice.action === "reject"}
          onConfirm={() => decide(choice)}
          onClose={() => setChoice(null)}
        />
      )}

      {toggling && (
        <ConfirmAction
          title={toggling.isActive ? "Deactivate?" : "Reactivate?"}
          message={
            toggling.isActive
              ? `${toggling.name} will be signed out and cannot sign in.`
              : `${toggling.name} will be able to sign in again.`
          }
          confirmLabel={toggling.isActive ? "Deactivate" : "Reactivate"}
          danger={toggling.isActive}
          onConfirm={() => toggle(toggling)}
          onClose={() => setToggling(null)}
        />
      )}

      {resetting && (
        <ResetPassword
          name={resetting.name}
          url={`/api/admin/officers/${resetting.id}/password`}
          onDone={(message) => {
            setNotice(message);
            setResetting(null);
          }}
          onClose={() => setResetting(null)}
        />
      )}
    </>
  );
}

"use client";

import PasswordForm from "@/components/password-form";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { ErrorState, Spinner } from "@/components/ui/states";
import { useApi } from "@/lib/client-api";
import AlertPreference from "./alert-preference";
import NameForm from "./name-form";
import type { ProfileData } from "./types";

export default function ProfileView() {
  const { data, error, loading, reload } = useApi<{ profile: ProfileData }>(
    "/api/student/profile",
  );
  const profile = data?.profile;

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account and academic details."
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner label="Loading profile..." />}

      {profile && (
        <>
          <Card
            title="Academic details"
            subtitle="Only the college office can change these."
          >
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Email", profile.email],
                ["Roll number", profile.rollNumber],
                [
                  "Department",
                  profile.departmentName
                    ? `${profile.departmentName} (${profile.department})`
                    : profile.department,
                ],
                ["Batch", profile.batch],
                ["Semester", profile.semester],
              ].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-xs font-semibold text-slate-500">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-slate-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <NameForm name={profile.name} onSaved={reload} />
            <PasswordForm />
          </div>

          <AlertPreference enabled={profile.emailAlerts} />
        </>
      )}
    </>
  );
}

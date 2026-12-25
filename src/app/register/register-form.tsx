"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { submitAuth } from "@/app/login/submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import RolePicker from "@/components/ui/role-picker";
import { ErrorState } from "@/components/ui/states";
import type { FieldErrors } from "@/lib/api";
import { useApi } from "@/lib/client-api";
import type { Role } from "@/lib/roles";

type Meta = {
  departments: { code: string; name: string }[];
  batches: { name: string }[];
};

const EMPTY_FORM = {
  name: "",
  email: "",
  rollNumber: "",
  employeeId: "",
  department: "",
  batch: "",
  semester: "",
  password: "",
  confirmPassword: "",
};

const SEMESTERS = Array.from({ length: 12 }, (_, index) => index + 1);

export default function RegisterForm() {
  const router = useRouter();
  const meta = useApi<Meta>("/api/meta");

  const [role, setRole] = useState<Role>("STUDENT");
  const [created, setCreated] = useState<{
    pending: boolean;
    verify: boolean;
    sent: boolean;
  } | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  const departments = meta.data?.departments ?? [];
  const batches = meta.data?.batches ?? [];
  const isStudent = role === "STUDENT";
  const isTeacher = role === "TEACHER";
  // A placement officer chooses from no list.
  const needsLists = isStudent || isTeacher;
  const nothingToChoose =
    needsLists &&
    meta.data !== null &&
    (departments.length === 0 || (isStudent && batches.length === 0));
  const ready = !needsLists || (meta.data !== null && !nothingToChoose);
  const choose = meta.loading ? "Loading..." : "Choose...";

  // The value, change handler and error message of one field.
  function field(name: keyof typeof EMPTY_FORM) {
    return {
      name,
      value: form[name],
      error: fieldErrors[name]?.[0],
      onChange: (event: { target: { value: string } }) => {
        const { value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
        setFieldErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldErrors({});

    const { name, email, password, rollNumber, batch, department } = form;

    if (password !== form.confirmPassword) {
      setFieldErrors({ confirmPassword: ["The passwords do not match."] });
      return;
    }

    setLoading(true);

    const account = { role, name, email, password };
    const result = await submitAuth(
      "/api/auth/register",
      isStudent
        ? {
            ...account,
            rollNumber,
            batch,
            department,
            semester: Number(form.semester),
          }
        : isTeacher
          ? { ...account, employeeId: form.employeeId, department }
          : account,
    );

    if (!result.ok) {
      setError(result.message);
      setFieldErrors(result.fieldErrors);
      setLoading(false);
      return;
    }

    const { pending, verify, sent } = result.data;
    if (pending || verify) {
      setCreated({
        pending: pending === true,
        verify: verify === true,
        sent: sent === true,
      });
      return;
    }

    router.replace("/");
    router.refresh();
  }

  if (created) {
    return (
      <div className="space-y-4" role="status">
        {created.sent && (
          <Alert tone="success">
            We sent a link to {form.email.trim()}. Open it to confirm your email.
            It works for 24 hours.
          </Alert>
        )}
        {created.verify && !created.sent && (
          <Alert tone="error">
            Your account is saved, but the email could not be sent.
          </Alert>
        )}
        {created.pending && (
          <Alert tone="info">
            An admin also has to approve your account before you can sign in.
          </Alert>
        )}
        {created.verify && (
          <p className="text-sm text-slate-500">
            No email? Look in your spam folder, or{" "}
            <Link
              href="/verify-email"
              className="font-semibold text-brand-700 hover:text-brand-800"
            >
              get a new link
            </Link>
            . Wrong address? Reload this page and register again.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <RolePicker
        roles={["STUDENT", "TEACHER", "PLACEMENT"]}
        value={role}
        onChange={(next) => {
          setRole(next);
          setError("");
          setFieldErrors({});
        }}
      />

      {needsLists && meta.error && (
        <ErrorState
          message={`Could not load departments and batches. ${meta.error}`}
          onRetry={meta.reload}
        />
      )}

      {nothingToChoose && (
        <Alert tone="info">
          Registration is not open yet: no departments or batches have been set
          up. Please contact the college office.
        </Alert>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input
            label="Full name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="Your full name"
            {...field("name")}
          />
        </div>

        <div className="sm:col-span-2">
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            placeholder="you@example.com"
            {...field("email")}
          />
        </div>

        {isStudent && (
          <Input
            label="Roll number"
            required
            maxLength={30}
            placeholder="Your roll number"
            {...field("rollNumber")}
          />
        )}

        {isTeacher && (
          <Input
            label="Employee ID"
            required
            maxLength={30}
            placeholder="Your employee ID"
            {...field("employeeId")}
          />
        )}

        {needsLists && (
          <Select
            label="Department"
            required
            disabled={!ready}
            {...field("department")}
          >
            <option value="" disabled>
              {choose}
            </option>
            {departments.map((department) => (
              <option key={department.code} value={department.code}>
                {department.name} ({department.code})
              </option>
            ))}
          </Select>
        )}

        {isStudent && (
          <>
            <Select
              label="Batch"
              required
              disabled={!ready}
              {...field("batch")}
            >
              <option value="" disabled>
                {choose}
              </option>
              {batches.map((batch) => (
                <option key={batch.name} value={batch.name}>
                  {batch.name}
                </option>
              ))}
            </Select>

            <Select label="Current semester" required {...field("semester")}>
              <option value="" disabled>
                Choose...
              </option>
              {SEMESTERS.map((semester) => (
                <option key={semester} value={semester}>
                  Semester {semester}
                </option>
              ))}
            </Select>
          </>
        )}

        {/* No maxLength: the browser would silently cut a pasted password. */}
        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          {...field("password")}
        />

        <Input
          label="Confirm password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          {...field("confirmPassword")}
        />
      </div>

      <Checkbox
        label="Show passwords"
        checked={showPassword}
        onChange={(event) => setShowPassword(event.target.checked)}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <Button
        type="submit"
        loading={loading}
        disabled={!ready}
        className="w-full"
      >
        {loading
          ? "Sending..."
          : isStudent
            ? "Create student account"
            : "Send for approval"}
      </Button>
    </form>
  );
}

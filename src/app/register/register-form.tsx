"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { submitAuth } from "@/app/login/submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import type { FieldErrors } from "@/lib/api";
import { useApi } from "@/lib/client-api";

type Meta = {
  departments: { code: string; name: string }[];
  batches: { name: string }[];
};

const EMPTY_FORM = {
  name: "",
  email: "",
  rollNumber: "",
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

  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  const departments = meta.data?.departments ?? [];
  const batches = meta.data?.batches ?? [];
  const nothingToChoose =
    meta.data !== null && (departments.length === 0 || batches.length === 0);
  const ready = meta.data !== null && !nothingToChoose;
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

    const { confirmPassword, semester, ...details } = form;

    if (details.password !== confirmPassword) {
      setFieldErrors({ confirmPassword: ["The passwords do not match."] });
      return;
    }

    setLoading(true);

    const result = await submitAuth("/api/auth/register", {
      ...details,
      semester: Number(semester),
    });

    if (!result.ok) {
      setError(result.message);
      setFieldErrors(result.fieldErrors);
      setLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {meta.error && (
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

        <Input
          label="Roll number"
          required
          maxLength={30}
          placeholder="Your roll number"
          {...field("rollNumber")}
        />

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

        <Select label="Batch" required disabled={!ready} {...field("batch")}>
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
        {loading ? "Creating account..." : "Create student account"}
      </Button>
    </form>
  );
}

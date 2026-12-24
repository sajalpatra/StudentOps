"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";

const EMPTY = { currentPassword: "", newPassword: "", confirmPassword: "" };

const FIELDS = [
  {
    name: "currentPassword",
    label: "Current password",
    autoComplete: "current-password",
  },
  {
    name: "newPassword",
    label: "New password",
    autoComplete: "new-password",
    hint: "At least 8 characters.",
  },
  {
    name: "confirmPassword",
    label: "Confirm new password",
    autoComplete: "new-password",
  },
] as const;

export default function PasswordForm() {
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setMessage("");
    setFieldErrors({});

    try {
      await apiFetch("/api/auth/password", { method: "PUT", body: values });
      setValues(EMPTY);
      setSaved(true);
    } catch (err) {
      setMessage(errorMessage(err));
      if (err instanceof ClientApiError) setFieldErrors(err.details ?? {});
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Change password">
      <form onSubmit={save} noValidate className="space-y-4">
        {saved && (
          <Alert tone="success">
            Password changed. Other devices have been signed out.
          </Alert>
        )}
        {message && <Alert tone="error">{message}</Alert>}
        {FIELDS.map((field) => (
          <Input
            key={field.name}
            type="password"
            label={field.label}
            hint={"hint" in field ? field.hint : undefined}
            autoComplete={field.autoComplete}
            value={values[field.name]}
            onChange={(event) =>
              setValues({ ...values, [field.name]: event.target.value })
            }
            error={fieldErrors[field.name]?.[0]}
          />
        ))}
        <Button type="submit" loading={saving}>
          Change password
        </Button>
      </form>
    </Card>
  );
}

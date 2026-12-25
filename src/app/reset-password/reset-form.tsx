"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { submitAuth } from "@/app/login/submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import type { FieldErrors } from "@/lib/api";

export default function ResetForm({ token }: { token: string }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setFieldErrors({});

    const result = await submitAuth("/api/auth/reset-password", {
      token,
      newPassword,
      confirmPassword,
    });
    setSaving(false);

    if (result.ok) {
      setDone(true);
    } else {
      setError(result.message);
      setFieldErrors(result.fieldErrors);
    }
  }

  if (done) {
    return (
      <div className="space-y-5">
        <Alert tone="success">
          Your password is changed, and every device has been signed out.
        </Alert>
        <Link href="/login" className={`${buttonClasses()} w-full`}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <Input
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        hint="At least 8 characters."
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        error={fieldErrors.newPassword?.[0]}
      />
      <Input
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
        error={fieldErrors.confirmPassword?.[0]}
      />
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" loading={saving} className="w-full">
        Save new password
      </Button>
    </form>
  );
}

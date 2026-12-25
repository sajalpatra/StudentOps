"use client";

import Link from "next/link";
import { useState } from "react";
import { submitAuth } from "@/app/login/submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";

// A button, not automatic: some mail programs open every link to scan it, and
// that would use the link up.
export default function ConfirmEmail({ token }: { token: string }) {
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setSaving(true);
    setError("");
    const result = await submitAuth("/api/auth/verify", { token });
    setSaving(false);

    if (result.ok) setDone(true);
    else setError(result.message);
  }

  if (done) {
    return (
      <div className="space-y-5">
        <Alert tone="success">
          Your email is confirmed. Teachers and placement officers can sign in
          once an admin has approved them.
        </Alert>
        <Link href="/login" className={`${buttonClasses()} w-full`}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert tone="error">
          {error} If you have already confirmed your email, just sign in.{" "}
          <Link href="/verify-email" className="font-semibold underline">
            Get a new link
          </Link>
        </Alert>
      )}
      <Button onClick={confirm} loading={saving} className="w-full">
        Confirm my email
      </Button>
    </div>
  );
}

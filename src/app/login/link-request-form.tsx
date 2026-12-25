"use client";

import { useState, type FormEvent } from "react";
import { submitAuth } from "./submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

/** Asks for an email address and requests a link for it. */
export default function LinkRequestForm({
  url,
  submitLabel,
  doneMessage,
}: {
  url: string;
  submitLabel: string;
  doneMessage: string;
}) {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState<string>();

  async function send(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setDone(false);
    setError("");
    setEmailError(undefined);

    const result = await submitAuth(url, { email });
    setSending(false);

    if (result.ok) {
      setDone(true);
    } else {
      setError(result.message);
      setEmailError(result.fieldErrors.email?.[0]);
    }
  }

  return (
    <form onSubmit={send} className="space-y-5">
      <Input
        label="Email address"
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@example.com"
        error={emailError}
      />
      {done && <Alert tone="success">{doneMessage}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <Button type="submit" loading={sending} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/field";
import { apiFetch, ClientApiError, errorMessage } from "@/lib/client-api";

export default function NameForm({
  name,
  onSaved,
}: {
  name: string;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");

    try {
      await apiFetch("/api/student/profile", {
        method: "PATCH",
        body: { name: value },
      });
      setValue(value.trim());
      setSaved(true);
      onSaved();
      // The sidebar shows the name too, and it is rendered on the server.
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ClientApiError
          ? (err.details?.name?.[0] ?? err.message)
          : errorMessage(err),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Your name">
      <form onSubmit={save} noValidate className="space-y-4">
        {saved && <Alert tone="success">Name updated.</Alert>}
        <Input
          label="Full name"
          value={value}
          maxLength={80}
          autoComplete="name"
          onChange={(event) => {
            setValue(event.target.value);
            setSaved(false);
          }}
          error={error || undefined}
        />
        <Button type="submit" loading={saving} disabled={value.trim() === name}>
          Save name
        </Button>
      </form>
    </Card>
  );
}

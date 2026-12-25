"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/field";
import { apiFetch, errorMessage } from "@/lib/client-api";

export default function AlertPreference({ enabled }: { enabled: boolean }) {
  const [checked, setChecked] = useState(enabled);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function change(next: boolean) {
    setChecked(next);
    setSaving(true);
    setMessage("");
    try {
      await apiFetch("/api/student/alerts", {
        method: "PATCH",
        body: { enabled: next },
      });
      setMessage("Saved.");
    } catch (failure) {
      setChecked(!next);
      setMessage(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Email alerts">
      <Checkbox
        label="Email me about low attendance and upcoming deadlines"
        checked={checked}
        disabled={saving}
        onChange={(event) => change(event.target.checked)}
      />
      <p role="status" className="mt-2 text-xs text-slate-500">
        {message}
      </p>
    </Card>
  );
}

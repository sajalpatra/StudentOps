"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { submitAuth } from "../submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export default function ConnectForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const result = await submitAuth("/api/auth/google/connect", { password });

    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <Button type="submit" loading={loading} className="w-full">
        Connect and sign in
      </Button>
    </form>
  );
}

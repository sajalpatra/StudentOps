"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { submitAuth } from "./submit-auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/field";
import RolePicker from "@/components/ui/role-picker";
import type { FieldErrors } from "@/lib/api";
import type { Role } from "@/lib/roles";

export default function LoginForm() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("STUDENT");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    setLoading(true);

    const result = await submitAuth("/api/auth/login", {
      email,
      password,
      role,
    });

    if (!result.ok) {
      setError(result.message);
      setFieldErrors(result.fieldErrors);
      setLoading(false);
      return;
    }

    // Stays "loading" while the next page opens. "/" picks the right workspace.
    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <RolePicker
        roles={["STUDENT", "TEACHER", "PLACEMENT", "ADMIN"]}
        value={role}
        onChange={(next) => {
          setRole(next);
          setError("");
        }}
      />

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
        error={fieldErrors.email?.[0]}
      />

      {/* No maxLength: the browser would silently cut a pasted password. */}
      <Input
        label="Password"
        name="password"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        placeholder="Enter your password"
        error={fieldErrors.password?.[0]}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Checkbox
          label="Show password"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
        />
        <Link
          href="/forgot-password"
          className="text-sm font-semibold text-brand-700 hover:text-brand-800"
        >
          Forgot password?
        </Link>
      </div>

      {error && (
        <Alert tone="error">
          {error}{" "}
          {fieldErrors.unverified && (
            <Link href="/verify-email" className="font-semibold underline">
              Send it again
            </Link>
          )}
        </Alert>
      )}

      <Button type="submit" loading={loading} className="w-full">
        {loading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

// Sends the login and registration forms. It uses plain fetch because apiFetch
// treats 401 ("wrong password" here) as an expired session.

import type { FieldErrors } from "@/lib/api";

export type AuthResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; message: string; fieldErrors: FieldErrors };

export async function submitAuth(
  url: string,
  body: unknown,
): Promise<AuthResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => null);

    if (response.ok) return { ok: true, data: data ?? {} };

    return {
      ok: false,
      message: data?.error ?? "Something went wrong. Please try again.",
      fieldErrors: data?.details ?? {},
    };
  } catch {
    return {
      ok: false,
      message: "Could not connect to StudentOps. Please try again.",
      fieldErrors: {},
    };
  }
}

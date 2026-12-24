// Browser-side helpers for calling our APIs from client components.

import { useCallback, useEffect, useState } from "react";

export class ClientApiError extends Error {
  readonly status: number;
  /** Per-field validation messages, if the server sent any. */
  readonly details?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    message: string,
    details?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ClientApiError";
    this.status = status;
    this.details = details;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  signal?: AbortSignal;
};

/**
 * Calls a JSON API and returns the data, or throws ClientApiError.
 * A 401 sends the user to /login, so do not use this for the login form.
 */
export async function apiFetch<T>(
  url: string,
  { method = "GET", body, signal }: Options = {},
): Promise<T> {
  const hasBody = body !== undefined;
  let response: Response;

  try {
    response = await fetch(url, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (signal?.aborted) throw error;

    throw new ClientApiError(
      0,
      "Could not connect to StudentOps. Please try again.",
    );
  }

  if (response.status === 401) {
    window.location.replace("/login");
    throw new ClientApiError(401, "Please sign in again.");
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ClientApiError(
      response.status,
      data?.error ?? "Something went wrong. Please try again.",
      data?.details,
    );
  }

  return data as T;
}

type Result<T> = {
  url: string;
  version: number;
  data: T | null;
  error: string | null;
};

/**
 * Loads a GET API. Pass null to wait (e.g. until a subject is chosen).
 * reload() keeps the old data on screen while fetching, so show a spinner only
 * when loading && !data.
 */
export function useApi<T>(url: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (url === null) return;

    const controller = new AbortController();

    apiFetch<T>(url, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult({ url, version, data, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setResult((previous) => ({
          url,
          version,
          data: previous?.url === url ? previous.data : null,
          error: errorMessage(error),
        }));
      });

    return () => controller.abort();
  }, [url, version]);

  // Never hand back the data of a different URL.
  const current = result?.url === url ? result : null;
  const loading = url !== null && current?.version !== version;
  const reload = useCallback(() => setVersion((value) => value + 1), []);

  return {
    data: current?.data ?? null,
    error: loading ? null : (current?.error ?? null),
    loading,
    reload,
  };
}

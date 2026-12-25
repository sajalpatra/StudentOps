// Browser-side helpers for calling our APIs from client components.

import { useCallback, useEffect, useState } from "react";
import { screenAffected, type Topics } from "@/lib/live-topics";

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
  /** Sent as JSON, or as an upload when it is FormData. */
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
  const isUpload = body instanceof FormData;
  const hasBody = body !== undefined && !isUpload;
  let response: Response;

  try {
    response = await fetch(url, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      // The browser sets the upload's Content-Type itself.
      body: isUpload ? body : hasBody ? JSON.stringify(body) : undefined,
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

/** The window event that means something was saved (see LiveUpdates). */
export const LIVE_CHANGE = "studentops:change";
export type LiveChangeEvent = CustomEvent<Topics>;

/**
 * Loads a GET API. Pass null to wait (e.g. until a subject is chosen).
 * reload() keeps the old data on screen while fetching, so show a spinner only
 * when loading && !data. It also reloads on its own when something it shows is
 * saved anywhere (see lib/live-topics), unless pauseLive() says the screen has
 * unsaved input to protect.
 */
export function useApi<T>(
  url: string | null,
  { pauseLive }: { pauseLive?: () => boolean } = {},
) {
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

  useEffect(() => {
    if (url === null) return;

    const update = (event: Event) => {
      const topics = (event as LiveChangeEvent).detail;
      if (screenAffected(url, topics) && !pauseLive?.()) reload();
    };
    window.addEventListener(LIVE_CHANGE, update);

    return () => window.removeEventListener(LIVE_CHANGE, update);
  }, [url, pauseLive, reload]);

  return {
    data: current?.data ?? null,
    error: loading ? null : (current?.error ?? null),
    loading,
    reload,
  };
}

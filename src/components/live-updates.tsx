"use client";

// Keeps the signed-in screens current. A hidden tab disconnects (browsers allow
// only a few open connections per site) and catches up when it is seen again.

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LIVE_CHANGE } from "@/lib/client-api";

export default function LiveUpdates() {
  const router = useRouter();

  useEffect(() => {
    let source: EventSource | null = null;
    let pending: number | undefined;
    let retry: number | undefined;
    let connectedBefore = false;

    // Several changes close together cause one refresh. The random part keeps
    // everyone from asking the server at the same moment.
    function refresh() {
      if (pending !== undefined) return;
      pending = window.setTimeout(
        () => {
          pending = undefined;
          window.dispatchEvent(new Event(LIVE_CHANGE)); // screens using useApi
          router.refresh(); // pages rendered on the server
        },
        200 + Math.random() * 600,
      );
    }

    function disconnect() {
      window.clearTimeout(retry);
      source?.close();
      source = null;
    }

    function connect() {
      if (source || document.hidden) return;

      source = new EventSource("/api/events");
      source.onmessage = refresh;
      source.onopen = () => {
        // Something may have changed while there was no connection.
        if (connectedBefore) refresh();
        connectedBefore = true;
      };
      source.onerror = () => {
        // The browser retries by itself unless the server refused.
        if (source?.readyState !== EventSource.CLOSED) return;
        disconnect();
        retry = window.setTimeout(connect, 10_000);
      };
    }

    function visibilityChanged() {
      if (document.hidden) disconnect();
      else connect();
    }

    document.addEventListener("visibilitychange", visibilityChanged);
    connect();

    return () => {
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.clearTimeout(pending);
      disconnect();
    };
  }, [router]);

  return null;
}

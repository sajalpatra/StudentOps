"use client";

// Keeps the signed-in screens current. A hidden tab disconnects (browsers allow
// only a few open connections per site) and catches up when it is seen again.

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LIVE_CHANGE } from "@/lib/client-api";
import { pageAffected, type Topics } from "@/lib/live-topics";

export default function LiveUpdates() {
  const router = useRouter();
  const pathname = usePathname();
  const page = useRef(pathname);

  useEffect(() => {
    page.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let source: EventSource | null = null;
    let pending: number | undefined;
    let retry: number | undefined;
    let connectedBefore = false;
    let changed: Topics = [];

    // Several changes close together cause one refresh. The random part keeps
    // everyone from asking the server at the same moment.
    function refresh(topics: Topics) {
      changed = changed && topics && [...new Set([...changed, ...topics])];
      if (pending !== undefined) return;
      pending = window.setTimeout(
        () => {
          const detail = changed;
          pending = undefined;
          changed = [];
          // Screens using useApi, then pages rendered on the server.
          window.dispatchEvent(new CustomEvent(LIVE_CHANGE, { detail }));
          if (pageAffected(page.current, detail)) router.refresh();
        },
        200 + Math.random() * 1300,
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
      source.onmessage = (event) => refresh(JSON.parse(event.data));
      source.onopen = () => {
        // Something may have changed while there was no connection.
        if (connectedBefore) refresh(null);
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

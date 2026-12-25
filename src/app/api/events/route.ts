// A connection that stays open and gets a line whenever something changes
// (server-sent events). See lib/live.

import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onChange } from "@/lib/live";

export const dynamic = "force-dynamic";

// Keeps proxies from closing a quiet connection.
const PING_MS = 25_000;
// The browser then reconnects, which checks the session again.
const LIFETIME_MS = 5 * 60_000;

export const GET = route(async (request) => {
  const { denied } = await authorize();
  if (denied) return denied;

  const encoder = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const unsubscribe = onChange(() => send("data: changed\n\n"));
      const ping = setInterval(() => send(": ping\n\n"), PING_MS);
      const expire = setTimeout(() => {
        stop();
        controller.close();
      }, LIFETIME_MS);

      stop = () => {
        unsubscribe();
        clearInterval(ping);
        clearTimeout(expire);
      };
      request.signal.addEventListener("abort", () => stop());
      send("retry: 3000\n\n");
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      // no-transform: compressing would hold messages back.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
});

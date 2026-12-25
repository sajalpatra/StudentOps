// A connection that stays open and gets a line whenever something changes
// (server-sent events). See lib/live.

import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onChange, trackConnection, type Change } from "@/lib/live";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Keeps proxies from closing a quiet connection.
const PING_MS = 25_000;
// The browser then reconnects, which checks the session again.
const LIFETIME_MS = 5 * 60_000;

export const GET = route(async (request) => {
  const { user, denied } = await authorize();
  if (denied) return denied;

  const student =
    user.role === "STUDENT"
      ? await prisma.student.findUnique({
          where: { userId: user.id },
          select: { id: true },
        })
      : null;
  const concerns = ({ studentIds }: Change) =>
    user.role !== "STUDENT" ||
    !studentIds ||
    (student !== null && studentIds.includes(student.id));

  const encoder = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const unsubscribe = onChange((change) => {
        if (concerns(change)) {
          send(`data: ${JSON.stringify(change.topics)}\n\n`);
        }
      });
      const ping = setInterval(() => send(": ping\n\n"), PING_MS);
      const close = () => {
        stop();
        controller.close();
      };
      const expire = setTimeout(close, LIFETIME_MS);
      const forget = trackConnection(close);

      stop = () => {
        unsubscribe();
        forget();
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

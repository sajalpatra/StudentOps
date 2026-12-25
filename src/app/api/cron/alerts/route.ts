// For a daily scheduler, which has no login. It must send the shared secret:
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" <site>/api/cron/alerts

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/api";
import { sendAlerts } from "@/lib/alerts";

const digest = (value: string) => createHash("sha256").update(value).digest();

export const POST = route(async (request) => {
  const secret = process.env.CRON_SECRET ?? "";
  const given = request.headers.get("authorization") ?? "";

  // A short or missing secret keeps this route closed.
  if (
    secret.length < 16 ||
    !timingSafeEqual(digest(given), digest(`Bearer ${secret}`))
  ) {
    throw new ApiError(401, "Not allowed.");
  }

  const result = await sendAlerts();
  if (!result) throw new ApiError(409, "No email service is set up yet.");

  return NextResponse.json(result);
});

import { NextResponse } from "next/server";
import { ApiError, route } from "@/lib/api";
import { buildDigests, emailedToday, sendAlerts } from "@/lib/alerts";
import { emailSettings } from "@/lib/email";
import { authorize } from "@/lib/guards";

/** A preview of who would be emailed, and about what. Sends nothing. */
export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const [digests, done] = await Promise.all([buildDigests(), emailedToday()]);

  return NextResponse.json({
    configured: emailSettings() !== null,
    students: digests.map(({ userId, name, email, sections }) => ({
      name,
      email,
      sections,
      sentToday: done.has(userId),
    })),
  });
});

export const POST = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const result = await sendAlerts();
  if (!result) throw new ApiError(409, "No email service is set up yet.");

  return NextResponse.json(result);
});

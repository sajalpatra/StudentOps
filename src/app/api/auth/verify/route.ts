import { NextResponse } from "next/server";
import { tokenSchema, tooManyRequests } from "../shared";
import { redeemAccountToken } from "@/lib/account-links";
import { parseBody, route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { z } from "zod";

// High on purpose: a whole class may share one IP address.
const IP_LIMIT = { limit: 200, windowMs: 60 * 60 * 1000 };

/** Confirms an email address with the token from the link. */
export const POST = route(async (request) => {
  const retryAfter = hitRateLimit(`verify:ip:${clientIp(request)}`, IP_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const { token } = await parseBody(request, z.object({ token: tokenSchema }));

  await prisma.$transaction(async (tx) => {
    const userId = await redeemAccountToken(tx, token, "VERIFY_EMAIL");
    await tx.user.update({
      where: { id: userId },
      data: { emailVerifiedAt: new Date() },
      select: { id: true },
    });
  });

  // Not signed in here: the link proves the address, not the password.
  return NextResponse.json({ success: true });
});

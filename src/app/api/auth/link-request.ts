// "Send me a link" for both kinds of link. The answer is always the same, so
// this cannot be used to find out who has an account.

import type { Prisma, TokenPurpose } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, tooManyRequests } from "./shared";
import { emailLinksReady, sendAccountLink } from "@/lib/account-links";
import { ApiError, parseBody, route } from "@/lib/api";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";

const WINDOW_MS = 60 * 60 * 1000;
// Stops someone filling another person's inbox.
const EMAIL_LIMIT = { limit: 3, windowMs: WINDOW_MS };
const IP_LIMIT = { limit: 60, windowMs: WINDOW_MS };

const bodySchema = z.object({ email: emailSchema });

export function linkRequestRoute(
  purpose: TokenPurpose,
  who: Prisma.UserWhereInput,
) {
  return route(async (request) => {
    const { email } = await parseBody(request, bodySchema);

    const retryAfter =
      hitRateLimit(`link:ip:${clientIp(request)}`, IP_LIMIT) ||
      hitRateLimit(`link:${purpose}:${email}`, EMAIL_LIMIT);
    if (retryAfter) return tooManyRequests(retryAfter);

    if (!emailLinksReady()) {
      throw new ApiError(
        503,
        "This server cannot send emails yet. Please contact the college office.",
      );
    }

    const user = await prisma.user.findFirst({
      where: { AND: [{ email }, who] },
      select: { id: true, name: true, email: true },
    });
    if (user) {
      // Not awaited: waiting only for real accounts would give them away.
      sendAccountLink(request, user, purpose).catch((error) =>
        logger.error("Could not send an account link", error),
      );
    }

    return NextResponse.json({ success: true });
  });
}

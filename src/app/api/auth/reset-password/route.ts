import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  BCRYPT_ROUNDS,
  newPasswordSchema,
  tokenSchema,
  tooManyRequests,
} from "../shared";
import { redeemAccountToken } from "@/lib/account-links";
import { ApiError, parseBody, route } from "@/lib/api";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { clientIp, hitRateLimit, resetRateLimit } from "@/lib/rate-limit";

const IP_LIMIT = { limit: 60, windowMs: 60 * 60 * 1000 };

const bodySchema = z
  .object({
    token: tokenSchema,
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match.",
  });

/** Chooses a new password with the token from the link. */
export const POST = route(async (request) => {
  const retryAfter = hitRateLimit(`reset:ip:${clientIp(request)}`, IP_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const { token, newPassword } = await parseBody(request, bodySchema);
  const password = await hash(newPassword, BCRYPT_ROUNDS);

  const user = await prisma.$transaction(async (tx) => {
    const id = await redeemAccountToken(tx, token, "RESET_PASSWORD");
    const account = await tx.user.findUnique({
      where: { id, isActive: true },
      select: { emailVerifiedAt: true },
    });
    if (!account) {
      throw new ApiError(
        403,
        "This account has been deactivated. Please contact the college office.",
      );
    }

    // A new password also ends every session (see lib/auth). The link came by
    // email, so it proves the address too.
    return tx.user.update({
      where: { id },
      data: {
        password,
        emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
      },
      select: { id: true, email: true },
    });
  });

  // Whoever forgot their password may have used up their sign-in tries.
  resetRateLimit(`login:email:${user.email}`);
  logger.info("Password reset by email", { userId: user.id });

  return NextResponse.json({ success: true });
});

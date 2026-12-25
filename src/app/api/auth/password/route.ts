// Every role changes its own password here.

import { compare, hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { BCRYPT_ROUNDS, newPasswordSchema, tooManyRequests } from "../shared";
import { cancelResetLink } from "@/lib/account-links";
import { ApiError, parseBody, route } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { authorize } from "@/lib/guards";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { hitRateLimit, resetRateLimit } from "@/lib/rate-limit";

// Stops someone using an unattended session to guess the current password.
const ATTEMPT_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };

const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password.").max(200),
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from the current one.",
  });

export const PUT = route(async (request) => {
  const { user, denied } = await authorize();
  if (denied) return denied;

  const data = await parseBody(request, passwordChangeSchema);

  const attemptKey = `password:${user.id}`;
  const retryAfter = hitRateLimit(attemptKey, ATTEMPT_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const account = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { password: true },
  });

  // 400, not 401: a 401 would sign the browser out.
  if (!(await compare(data.currentPassword, account.password))) {
    throw new ApiError(400, "Your current password is incorrect.", {
      currentPassword: ["Your current password is incorrect."],
    });
  }

  const passwordHash = await hash(data.newPassword, BCRYPT_ROUNDS);

  await prisma.user.update({
    where: { id: user.id },
    data: { password: passwordHash },
    select: { id: true },
  });

  await cancelResetLink(user.id);
  resetRateLimit(attemptKey);
  logger.info("Password changed", { userId: user.id });

  // Every older session stops working now, so give this browser a new one.
  const response = NextResponse.json({ success: true });
  setSessionCookie(response, createSessionToken(user, passwordHash));

  return response;
});

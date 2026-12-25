// Step 3, first time only: the password proves the account is theirs.

import { compare } from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { passwordSchema, tooManyRequests } from "../../shared";
import { ApiError, parseBody, route } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { LINK_COOKIE, readLinkToken, shortCookie } from "@/lib/google";
import { prisma } from "@/lib/prisma";
import { hitRateLimit, resetRateLimit } from "@/lib/rate-limit";

// The same count as the sign-in form, so this is not a second way to guess.
const EMAIL_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };

const bodySchema = z.object({
  password: passwordSchema.min(1, "Enter your password."),
});

export const POST = route(async (request) => {
  const identity = readLinkToken((await cookies()).get(LINK_COOKIE)?.value);
  if (!identity) {
    throw new ApiError(400, "Please start again with Continue with Google.");
  }

  const { password } = await parseBody(request, bodySchema);

  const emailKey = `login:email:${identity.email}`;
  const retryAfter = hitRateLimit(emailKey, EMAIL_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const user = await prisma.user.findUnique({
    where: { email: identity.email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      password: true,
      isActive: true,
      pendingApproval: true,
      emailVerifiedAt: true,
    },
  });

  if (!user || !(await compare(password, user.password))) {
    throw new ApiError(401, "Wrong password.");
  }
  if (user.pendingApproval) {
    throw new ApiError(403, "Your account is waiting for admin approval.");
  }
  if (!user.isActive) {
    throw new ApiError(
      403,
      "This account has been deactivated. Please contact the college office.",
    );
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      googleId: identity.googleId,
      // Google has already checked that this address is theirs.
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
    },
    select: { id: true },
  });
  resetRateLimit(emailKey);

  const { id, email, name, role } = user;
  const response = NextResponse.json({ success: true });
  setSessionCookie(
    response,
    createSessionToken({ id, email, name, role }, user.password),
  );
  response.headers.append("Set-Cookie", shortCookie(LINK_COOKIE, "", 0));

  return response;
});

import { compare } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema, passwordSchema, tooManyRequests } from "../shared";
import { ApiError, parseBody, route } from "@/lib/api";
import { createSessionToken, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  clientIp,
  hitRateLimit,
  refundRateLimit,
  resetRateLimit,
} from "@/lib/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const EMAIL_LIMIT = { limit: 5, windowMs: WINDOW_MS };
// Higher than the email limit: a whole college can share one IP address.
const IP_LIMIT = { limit: 30, windowMs: WINDOW_MS };

// A real hash (same cost as stored passwords) of a random value. Comparing
// against it makes an unknown email take as long as a wrong password.
const DUMMY_HASH =
  "$2b$12$/0d5Jg2mKu3sZLPcGOKPQeuCIS9oTRI9TZvOObM9X53hnfTkE4uSi";

const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema.min(1, "Enter your password."),
});

export const POST = route(async (request) => {
  const { email, password } = await parseBody(request, loginSchema);

  const ipKey = `login:ip:${clientIp(request)}`;
  const emailKey = `login:email:${email}`;

  // Counted before the password check, so parallel guesses are limited too.
  const retryAfter =
    hitRateLimit(ipKey, IP_LIMIT) || hitRateLimit(emailKey, EMAIL_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      password: true,
      role: true,
      isActive: true,
    },
  });

  const passwordMatches = await compare(password, user?.password ?? DUMMY_HASH);

  if (!user || !passwordMatches) {
    throw new ApiError(401, "Invalid email or password.");
  }

  // Only said after the password was correct, so it reveals nothing to others.
  if (!user.isActive) {
    throw new ApiError(
      403,
      "This account has been deactivated. Please contact the college office.",
    );
  }

  resetRateLimit(emailKey);
  refundRateLimit(ipKey);

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };

  const response = NextResponse.json({ user: safeUser });
  setSessionCookie(response, createSessionToken(safeUser, user.password));

  return response;
});


import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import * as jwt from "jsonwebtoken";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/roles";

const COOKIE_NAME = "studentops_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters.");
  }

  return secret;
}

// Changes whenever the password does, so a token made with the old one stops working.
function passwordFingerprint(passwordHash: string): string {
  return createHash("sha256").update(passwordHash).digest("base64url");
}

export function createSessionToken(
  user: SessionUser,
  passwordHash: string
): string {
  return jwt.sign(
    {
      email: user.email,
      role: user.role,
      pwd: passwordFingerprint(passwordHash),
    },
    getAuthSecret(),
    {
      subject: user.id,
      expiresIn: SESSION_DURATION_SECONDS,
    }
  );
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;

  if (!token) return null;

  // Read outside the try block: a missing secret or a database failure is a
  // server error, and must not look like "you are signed out".
  const secret = getAuthSecret();
  let userId: string;
  let fingerprint: unknown;

  try {
    const payload = jwt.verify(token, secret);

    if (typeof payload === "string" || typeof payload.sub !== "string") {
      return null;
    }

    userId = payload.sub;
    fingerprint = payload.pwd;
  } catch {
    // Expired, tampered with or malformed token.
    return null;
  }

  // A deactivated user counts as signed out, even with a valid token.
  const account = await prisma.user.findUnique({
    where: { id: userId, isActive: true },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      password: true,
    },
  });

  if (!account || passwordFingerprint(account.password) !== fingerprint) {
    return null;
  }

  // Listed one by one so the password hash never leaves this function.
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
  };
}

export function setSessionCookie(
  response: Response,
  token: string
): void {
  const cookieValue = [
    `${COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DURATION_SECONDS}`,
    ...(process.env.NODE_ENV === "production" ? ["Secure"] : []),
  ].join("; ");

  response.headers.append("Set-Cookie", cookieValue);
}

export function clearSessionCookie(response: Response): void {
  response.headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${
      process.env.NODE_ENV === "production" ? "; Secure" : ""
    }`
  );
}

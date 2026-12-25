// One-time links sent by email: "confirm your address" and "choose a new
// password". The database keeps only a hash of each token.

import { createHash, randomBytes } from "node:crypto";
import type { Prisma, TokenPurpose } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { emailSettings, isReservedAddress, sendEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";

const LINKS: Record<
  TokenPurpose,
  { path: string; hours: number; subject: string; text: (link: string) => string }
> = {
  VERIFY_EMAIL: {
    path: "/verify-email",
    hours: 24,
    subject: "Confirm your email for StudentOps",
    text: (link) =>
      `Open this link to confirm your email address:\n\n${link}\n\nIt works for 24 hours. If you did not create a StudentOps account, ignore this email.`,
  },
  RESET_PASSWORD: {
    path: "/reset-password",
    hours: 1,
    subject: "Choose a new StudentOps password",
    text: (link) =>
      `Open this link to choose a new password:\n\n${link}\n\nIt works once, for 1 hour. If you did not ask for this, ignore this email: your password stays the same.`,
  },
};

const isProduction = () => process.env.NODE_ENV === "production";

// Never taken from the request on a real server: its Host header can be faked,
// which would send someone's link to an attacker's site.
function siteAddress(request: Request): string {
  return process.env.APP_URL?.trim() || new URL(request.url).origin;
}

/**
 * Whether links can reach people. While they cannot, email addresses are not
 * checked at sign-in. On your own computer they are printed in the terminal.
 */
export function emailLinksReady(): boolean {
  return (
    !isProduction() ||
    (emailSettings() !== null && Boolean(process.env.APP_URL?.trim()))
  );
}

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** Makes a new link, which replaces the person's earlier one, and sends it. */
export async function sendAccountLink(
  request: Request,
  user: { id: string; name: string; email: string },
  purpose: TokenPurpose,
) {
  const { path, hours, subject, text } = LINKS[purpose];
  const token = randomBytes(32).toString("base64url");
  const data = {
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + hours * 60 * 60 * 1000),
  };

  await prisma.accountToken.upsert({
    where: { userId_purpose: { userId: user.id, purpose } },
    create: { userId: user.id, purpose, ...data },
    update: data,
    select: { id: true },
  });

  const link = new URL(`${path}?token=${token}`, siteAddress(request)).href;
  const settings = emailSettings();

  if (settings && !isReservedAddress(user.email)) {
    await sendEmail(settings, {
      to: user.email,
      name: user.name,
      subject,
      text: `Hello ${user.name},\n\n${text(link)}`,
    });
  } else if (!isProduction()) {
    // The one place a token is logged, and never on a real server.
    logger.info(`Email not sent (local testing). ${subject}: ${link}`);
  }
}

/** Uses up a link and returns whose it was. Call it inside a transaction. */
export async function redeemAccountToken(
  tx: Prisma.TransactionClient,
  token: string,
  purpose: TokenPurpose,
): Promise<string> {
  const where = {
    tokenHash: hashToken(token),
    purpose,
    expiresAt: { gte: new Date() },
  };
  const found = await tx.accountToken.findFirst({
    where,
    select: { userId: true },
  });
  // Of two requests with the same link, only one deletes the row.
  const { count } = await tx.accountToken.deleteMany({ where });

  if (!found || count === 0) {
    throw new ApiError(
      400,
      "This link has expired or was already used. Ask for a new one.",
    );
  }

  return found.userId;
}

/** An unused reset link must not undo a password that was changed since. */
export async function cancelResetLink(userId: string) {
  await prisma.accountToken.deleteMany({
    where: { userId, purpose: "RESET_PASSWORD" },
  });
}

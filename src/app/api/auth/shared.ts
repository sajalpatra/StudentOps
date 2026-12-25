// Used by the handlers that check or set passwords.

import { truncates } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";

export const BCRYPT_ROUNDS = 12;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long.")
  .email("Enter a valid email address.");

// bcrypt ignores everything after 72 BYTES (not characters), so refuse longer
// passwords instead of silently cutting them.
export const passwordSchema = z
  .string()
  .refine(
    (password) => !truncates(password),
    "Password is too long (72 bytes at most; emoji and non-English letters count as more than one).",
  );

/** For a password being set (not one being checked). */
export const newPasswordSchema = passwordSchema.min(
  8,
  "Use at least 8 characters.",
);

/** The secret part of a link sent by email. */
export const tokenSchema = z.string().min(1, "The link is incomplete.").max(200);

export function tooManyRequests(retryAfterSeconds: number) {
  const minutes = Math.ceil(retryAfterSeconds / 60);
  const wait = minutes === 1 ? "1 minute" : `${minutes} minutes`;

  return NextResponse.json(
    { error: `Too many attempts. Try again in ${wait}.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

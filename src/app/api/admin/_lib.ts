// Checks and actions shared by the admin route handlers.

import type { Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { z } from "zod";
import { BCRYPT_ROUNDS, newPasswordSchema } from "@/app/api/auth/shared";
import { holdBatch, holdDepartment } from "@/lib/academics";
import { cancelResetLink } from "@/lib/account-links";
import { ApiError } from "@/lib/api";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { resetRateLimit } from "@/lib/rate-limit";

/**
 * Rejects a department code that is not in the Department table. Save the
 * record in the same transaction, so the department cannot be removed meanwhile.
 */
export async function assertDepartment(
  tx: Prisma.TransactionClient,
  code: string,
  field = "department",
) {
  if (!(await holdDepartment(tx, code))) {
    throw new ApiError(400, "Choose a department from the list.", {
      [field]: ["Unknown department."],
    });
  }
}

export async function assertBatch(tx: Prisma.TransactionClient, name: string) {
  if (!(await holdBatch(tx, name))) {
    throw new ApiError(400, "Choose a batch from the list.", {
      batch: ["Unknown batch."],
    });
  }
}

/** An admin must never lock themself out. */
export function assertNotSelf(adminUserId: string, targetUserId: string) {
  if (adminUserId === targetUserId) {
    throw new ApiError(400, "You cannot deactivate your own account.");
  }
}

export const resetPasswordSchema = z.object({ password: newPasswordSchema });

/** Changing the password also signs the user out everywhere (see lib/auth). */
export async function setTemporaryPassword(
  account: { id: string; email: string },
  password: string,
) {
  await prisma.user.update({
    where: { id: account.id },
    data: { password: await hash(password, BCRYPT_ROUNDS) },
    select: { id: true },
  });

  await cancelResetLink(account.id);
  // Someone who forgot their password may have locked their own login.
  resetRateLimit(`login:email:${account.email}`);
  logger.info("Password reset by an admin", { userId: account.id });
}

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const nameSchema = z.string().trim().min(2, "Enter a name.").max(80);

export const codeSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9-]{1,10}$/, "Use 1-10 letters, numbers or hyphens.");

export async function assertDepartmentCodeFree(
  code: string,
  id?: string,
  db: Prisma.TransactionClient = prisma,
) {
  const taken = await db.department.findFirst({
    where: {
      code: { equals: code, mode: "insensitive" },
      id: id ? { not: id } : undefined,
    },
    select: { id: true },
  });

  if (taken) {
    throw new ApiError(409, "That department code already exists.", {
      code: ["Already in use."],
    });
  }
}

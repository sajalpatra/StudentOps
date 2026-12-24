import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const batchSchema = z.object({
  name: z.string().trim().min(2, "Enter a batch name.").max(30),
});

export async function assertBatchNameFree(
  name: string,
  id?: string,
  db: Prisma.TransactionClient = prisma,
) {
  const matches = await db.batch.findMany({
    where: {
      name: { equals: name, mode: "insensitive" },
      id: id ? { not: id } : undefined,
    },
    select: { name: true },
  });

  // The filter treats "_" and "%" as wildcards, so compare again.
  if (matches.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, "That batch already exists.", {
      name: ["Already in use."],
    });
  }
}

import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { lockBatch } from "@/lib/academics";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertBatchNameFree, batchSchema } from "../_schema";

const paramsSchema = z.object({ id: idSchema });

// The lock keeps students from being added to the batch while it changes.
async function requireBatch(tx: Prisma.TransactionClient, id: string) {
  const batch = await lockBatch(tx, id);
  if (!batch) throw new ApiError(404, "Batch not found.");

  return batch;
}

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const { name } = await parseBody(request, batchSchema);

  await prisma.$transaction(async (tx) => {
    const batch = await requireBatch(tx, id);
    await assertBatchNameFree(name, id, tx);

    // Students store the batch name as text, so rename them in the same step.
    await tx.batch.update({ where: { id }, data: { name } });
    await tx.student.updateMany({
      where: { batch: batch.name },
      data: { batch: name },
    });
  });

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);

  await prisma.$transaction(async (tx) => {
    const batch = await requireBatch(tx, id);

    if ((await tx.student.count({ where: { batch: batch.name } })) > 0) {
      throw new ApiError(409, "This batch has students and cannot be deleted.");
    }

    await tx.batch.delete({ where: { id }, select: { id: true } });
  });

  return NextResponse.json({ success: true });
});

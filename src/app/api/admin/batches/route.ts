import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertBatchNameFree, batchSchema } from "./_schema";

export const POST = route(async (request) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const data = await parseBody(request, batchSchema);
  await assertBatchNameFree(data.name);

  await prisma.batch.create({ data, select: { id: true } });

  return NextResponse.json({ success: true }, { status: 201 });
});

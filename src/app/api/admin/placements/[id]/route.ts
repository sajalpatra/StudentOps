import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartments, placementSchema } from "../_schema";

const paramsSchema = z.object({ id: idSchema });

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN", "PLACEMENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, placementSchema);
  await prisma.$transaction(async (tx) => {
    await assertDepartments(tx, data.departmentCodes);
    await tx.placement.update({ where: { id }, data, select: { id: true } });
  });

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN", "PLACEMENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);

  const { count } = await prisma.placement.deleteMany({ where: { id } });
  if (count === 0) throw new ApiError(404, "Placement not found.");

  return NextResponse.json({ success: true });
});

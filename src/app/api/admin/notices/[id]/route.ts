import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartment } from "../../_lib";
import { noticeSchema } from "../_schema";

const paramsSchema = z.object({ id: idSchema });

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, noticeSchema);
  await prisma.$transaction(async (tx) => {
    if (data.departmentCode) {
      await assertDepartment(tx, data.departmentCode, "departmentCode");
    }
    await tx.notice.update({ where: { id }, data, select: { id: true } });
  });

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);

  const { count } = await prisma.notice.deleteMany({ where: { id } });
  if (count === 0) throw new ApiError(404, "Notice not found.");

  return NextResponse.json({ success: true });
});

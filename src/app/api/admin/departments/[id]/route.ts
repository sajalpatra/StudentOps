import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { lockDepartment } from "@/lib/academics";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartmentCodeFree, codeSchema, nameSchema } from "../_schema";
import { isDepartmentUsed } from "../_usage";

const paramsSchema = z.object({ id: idSchema });
const updateSchema = z.object({ name: nameSchema, code: codeSchema.optional() });

// The lock makes "is it used?" stay true until the change is saved.
async function requireDepartment(tx: Prisma.TransactionClient, id: string) {
  const department = await lockDepartment(tx, id);
  if (!department) throw new ApiError(404, "Department not found.");

  return department;
}

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, updateSchema);

  await prisma.$transaction(async (tx) => {
    const department = await requireDepartment(tx, id);
    let code: string | undefined;

    // A difference in case alone is ignored, so "Other" survives a name edit.
    if (data.code && data.code.toUpperCase() !== department.code.toUpperCase()) {
      code = data.code.toUpperCase();

      // Other records store the code as text, so changing it would orphan them.
      if (await isDepartmentUsed(department.code, tx)) {
        throw new ApiError(409, "The code is in use and cannot be changed.", {
          code: ["Fixed once used."],
        });
      }
      await assertDepartmentCodeFree(code, id, tx);
    }

    await tx.department.update({
      where: { id },
      data: { name: data.name, code },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);

  await prisma.$transaction(async (tx) => {
    const department = await requireDepartment(tx, id);

    if (await isDepartmentUsed(department.code, tx)) {
      throw new ApiError(409, "This department is in use and cannot be deleted.");
    }

    await tx.department.delete({ where: { id }, select: { id: true } });
  });

  return NextResponse.json({ success: true });
});

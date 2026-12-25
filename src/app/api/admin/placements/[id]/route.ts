import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { lockPlacement } from "@/lib/placements";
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

  // Deleting also deletes every student's row for this drive, so a drive that
  // someone registered for is kept as a record.
  await prisma.$transaction(async (tx) => {
    if (!(await lockPlacement(tx, id))) {
      throw new ApiError(404, "Placement not found.");
    }

    const registered = await tx.placementApplication.count({
      where: { placementId: id, registeredAt: { not: null } },
    });
    if (registered > 0) {
      throw new ApiError(
        409,
        "Students have registered for this drive, so it cannot be deleted.",
      );
    }

    await tx.placement.deleteMany({ where: { id } });
  });

  return NextResponse.json({ success: true });
});

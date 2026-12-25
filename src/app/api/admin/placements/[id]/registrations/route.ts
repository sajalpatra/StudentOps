// Who registered for a drive. Students appear here only after choosing to
// register; what they merely track stays private.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const GET = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN", "PLACEMENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const placement = await prisma.placement.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!placement) throw new ApiError(404, "Placement not found.");

  const rows = await prisma.placementApplication.findMany({
    where: {
      placementId: id,
      registeredAt: { not: null },
      student: { user: { isActive: true } },
    },
    select: {
      registeredAt: true,
      result: true,
      student: {
        select: {
          id: true,
          rollNumber: true,
          department: true,
          semester: true,
          user: { select: { name: true, email: true } },
        },
      },
    },
    orderBy: { registeredAt: "asc" },
  });

  return NextResponse.json({
    students: rows.map(({ student: { user, ...student }, ...row }) => ({
      ...student,
      ...user,
      ...row,
    })),
  });
});

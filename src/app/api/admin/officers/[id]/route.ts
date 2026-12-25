import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({ isActive: z.boolean() });

/** Takes away, or gives back, a placement officer's access. */
export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { isActive } = await parseBody(request, bodySchema);

  const { count } = await prisma.user.updateMany({
    where: { id, role: "PLACEMENT", pendingApproval: false },
    data: { isActive },
  });
  if (count === 0) throw new ApiError(404, "Placement officer not found.");

  return NextResponse.json({ success: true });
});

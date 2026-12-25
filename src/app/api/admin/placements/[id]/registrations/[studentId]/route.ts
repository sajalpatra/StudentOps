import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

const paramsSchema = z.object({ id: idSchema, studentId: idSchema });
const bodySchema = z.object({
  result: z.enum(["SHORTLISTED", "SELECTED", "REJECTED"]).nullable(),
});

/** Records the outcome. The student sees it on their Placements page. */
export const PUT = route<{ id: string; studentId: string }>(
  async (request, context) => {
    const { denied } = await authorize("ADMIN", "PLACEMENT");
    if (denied) return denied;

    const { id, studentId } = await parseParams(context.params, paramsSchema);
    const { result } = await parseBody(request, bodySchema);

    const { count } = await prisma.placementApplication.updateMany({
      where: { placementId: id, studentId, registeredAt: { not: null } },
      data: { result },
    });
    if (count === 0) {
      throw new ApiError(404, "This student has not registered for the drive.");
    }

    return NextResponse.json({ success: true });
  },
);

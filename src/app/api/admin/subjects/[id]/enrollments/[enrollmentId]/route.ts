import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

const paramsSchema = z.object({ id: idSchema, enrollmentId: idSchema });

export const DELETE = route<{ id: string; enrollmentId: string }>(
  async (_request, context) => {
    const { denied } = await authorize("ADMIN");
    if (denied) return denied;

    const { id, enrollmentId } = await parseParams(context.params, paramsSchema);

    const { count } = await prisma.enrollment.deleteMany({
      where: { id: enrollmentId, subjectId: id },
    });
    if (count === 0) throw new ApiError(404, "Enrollment not found.");

    return NextResponse.json({ success: true });
  },
);

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { enrolledStudentIds } from "@/lib/student";

const paramsSchema = z.object({ id: idSchema, enrollmentId: idSchema });

export const DELETE = route<{ id: string; enrollmentId: string }>(
  async (request, context) => {
    const { denied } = await authorize("ADMIN");
    if (denied) return denied;

    const { id, enrollmentId } = await parseParams(context.params, paramsSchema);

    // Read first, so the student who is removed hears about it too.
    onlyStudents(request, await enrolledStudentIds(id));
    const { count } = await prisma.enrollment.deleteMany({
      where: { id: enrollmentId, subjectId: id },
    });
    if (count === 0) throw new ApiError(404, "Enrollment not found.");

    return NextResponse.json({ success: true });
  },
);

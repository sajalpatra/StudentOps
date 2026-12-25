import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import { placementVisibilityWhere } from "@/lib/visibility";

// A student's own note of where they are with a placement. The student always
// comes from the session, so nobody can write another student's status.

const paramsSchema = z.object({ id: idSchema });
const bodySchema = z.object({
  status: z.enum(["INTERESTED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"]),
});

export const PUT = route<{ id: string }>(async (request, { params }) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const { id } = await parseParams(params, paramsSchema);
  const { status } = await parseBody(request, bodySchema);

  const placement = await prisma.placement.findFirst({
    where: { AND: [{ id }, placementVisibilityWhere(student.department)] },
    select: { minSemester: true },
  });
  if (!placement) throw new ApiError(404, "Placement not found.");

  const eligible =
    placement.minSemester === null || student.semester >= placement.minSemester;
  if (!eligible && status !== "INTERESTED") {
    throw new ApiError(409, "You are not eligible for this placement yet.");
  }

  await prisma.placementApplication.upsert({
    where: { studentId_placementId: { studentId: student.id, placementId: id } },
    create: { studentId: student.id, placementId: id, status },
    update: { status },
    select: { id: true },
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (request, { params }) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const { id } = await parseParams(params, paramsSchema);

  const registered = await prisma.placementApplication.findFirst({
    where: {
      studentId: student.id,
      placementId: id,
      registeredAt: { not: null },
    },
    select: { id: true },
  });
  if (registered) {
    throw new ApiError(409, "You are registered for this drive.");
  }

  await prisma.placementApplication.deleteMany({
    where: { studentId: student.id, placementId: id },
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

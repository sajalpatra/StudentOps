// Registering for a drive shares the student's name, roll number, department,
// semester and email with the placement cell. The student comes from the session.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { isPastDay } from "@/lib/dates";
import { authorize } from "@/lib/guards";
import { holdPlacement } from "@/lib/placements";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import { placementVisibilityWhere } from "@/lib/visibility";

const paramsSchema = z.object({ id: idSchema });

/** An open drive of the student's own department, with their row if any. */
async function findOpenDrive(
  student: { id: string; department: string },
  id: string,
) {
  const placement = await prisma.placement.findFirst({
    where: { AND: [{ id }, placementVisibilityWhere(student.department)] },
    select: {
      minSemester: true,
      deadline: true,
      applications: {
        where: { studentId: student.id },
        select: { status: true, registeredAt: true, result: true },
      },
    },
  });
  if (!placement) throw new ApiError(404, "Placement not found.");
  if (isPastDay(placement.deadline)) {
    throw new ApiError(409, "The deadline has passed.");
  }

  return placement;
}

export const PUT = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const { id } = await parseParams(context.params, paramsSchema);
  const placement = await findOpenDrive(student, id);

  if (
    placement.minSemester !== null &&
    student.semester < placement.minSemester
  ) {
    throw new ApiError(409, "You are not eligible for this placement yet.");
  }

  const current = placement.applications[0];
  await prisma.$transaction(async (tx) => {
    if (!(await holdPlacement(tx, id))) {
      throw new ApiError(404, "Placement not found.");
    }

    await tx.placementApplication.upsert({
      where: {
        studentId_placementId: { studentId: student.id, placementId: id },
      },
      create: {
        studentId: student.id,
        placementId: id,
        status: "APPLIED",
        registeredAt: new Date(),
      },
      update: {
        registeredAt: current?.registeredAt ?? new Date(),
        status: current?.status === "INTERESTED" ? "APPLIED" : undefined,
      },
      select: { id: true },
    });
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const { id } = await parseParams(context.params, paramsSchema);
  const placement = await findOpenDrive(student, id);

  if (placement.applications[0]?.result) {
    throw new ApiError(409, "The placement cell has already decided.");
  }

  await prisma.placementApplication.updateMany({
    where: { studentId: student.id, placementId: id },
    data: { registeredAt: null },
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

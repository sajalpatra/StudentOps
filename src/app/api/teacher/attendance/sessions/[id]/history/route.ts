import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";

export const GET = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const teacher = await requireTeacher(user);

  const session = await prisma.attendanceSession.findFirst({
    where: { id, subject: { teacherId: teacher.id } },
    select: { id: true },
  });
  if (!session) throw new ApiError(404, "Class not found.");

  const audits = await prisma.attendanceAudit.findMany({
    where: { record: { sessionId: id } },
    select: {
      id: true,
      oldStatus: true,
      newStatus: true,
      changedAt: true,
      changedBy: { select: { name: true } },
      record: {
        select: {
          student: {
            select: { rollNumber: true, user: { select: { name: true } } },
          },
        },
      },
    },
    orderBy: { changedAt: "desc" },
    take: 300,
  });

  return NextResponse.json({
    history: audits.map(({ record, changedBy, ...audit }) => ({
      ...audit,
      rollNumber: record.student.rollNumber,
      studentName: record.student.user.name,
      changedBy: changedBy?.name ?? null,
    })),
  });
});

import type { AttendanceStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { recordsSchema } from "../../schema";
import { enrolledStudentWhere } from "@/components/teacher/queries";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";

const updateSchema = z.object({
  version: z.number().int().min(0),
  records: recordsSchema,
});

export const PUT = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { version, records } = await parseBody(request, updateSchema);
  const teacher = await requireTeacher(user);
  const session = await prisma.attendanceSession.findFirst({
    where: { id, subject: { teacherId: teacher.id } },
    select: { subjectId: true },
  });
  if (!session) throw new ApiError(404, "Class not found.");

  await prisma.$transaction(async (tx) => {
    // Matching on version locks the row. Of two saves made from the same data,
    // the second matches nothing and is rejected.
    const { count } = await tx.attendanceSession.updateMany({
      where: { id, version },
      data: { version: { increment: 1 } },
    });
    if (count === 0) {
      throw new ApiError(
        409,
        "This attendance was changed by another save. Reload and try again.",
      );
    }

    const existing = await tx.attendanceRecord.findMany({
      where: { sessionId: id },
      select: { id: true, studentId: true, status: true },
    });
    const enrolled = await tx.student.findMany({
      where: enrolledStudentWhere(session.subjectId),
      select: { id: true },
    });

    const byStudent = new Map(
      existing.map((record) => [record.studentId, record]),
    );
    const allowed = new Set([
      ...enrolled.map((student) => student.id),
      ...byStudent.keys(),
    ]);

    if (!records.every((record) => allowed.has(record.studentId))) {
      throw new ApiError(400, "A student is not enrolled in this subject.");
    }

    const added = records.filter((record) => !byStudent.has(record.studentId));
    const changed = records.flatMap((record) => {
      const old = byStudent.get(record.studentId);

      return old && old.status !== record.status
        ? [{ recordId: old.id, oldStatus: old.status, newStatus: record.status }]
        : [];
    });

    const statuses: AttendanceStatus[] = ["PRESENT", "ABSENT", "LATE"];
    for (const status of statuses) {
      const ids = changed
        .filter((change) => change.newStatus === status)
        .map((change) => change.recordId);

      if (ids.length > 0) {
        await tx.attendanceRecord.updateMany({
          where: { id: { in: ids } },
          data: { status },
        });
      }
    }

    const created =
      added.length === 0
        ? []
        : await tx.attendanceRecord.createManyAndReturn({
            data: added.map((record) => ({ ...record, sessionId: id })),
            select: { id: true, status: true },
          });

    await tx.attendanceAudit.createMany({
      data: [
        ...changed,
        ...created.map((record) => ({
          recordId: record.id,
          oldStatus: null,
          newStatus: record.status,
        })),
      ].map((audit) => ({ ...audit, changedById: user.id })),
    });
  });

  onlyStudents(
    request,
    records.map((record) => record.studentId),
  );
  return NextResponse.json({ version: version + 1 });
});

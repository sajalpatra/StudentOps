import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { dateSchema, periodSchema, recordsSchema } from "./schema";
import { enrolledStudentWhere } from "@/components/teacher/queries";
import { ApiError, idSchema, parseBody, parseQuery, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireOwnSubject, requireTeacher } from "@/lib/teacher";

const classSchema = z.object({
  subjectId: idSchema,
  date: dateSchema,
  period: periodSchema,
});

const createSchema = classSchema.extend({ records: recordsSchema });

/** The roster of one class: its students and, if already saved, their marks. */
export const GET = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { subjectId, date, period } = parseQuery(request, classSchema);
  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, subjectId);

  const session = await prisma.attendanceSession.findUnique({
    where: {
      subjectId_sessionDate_period: { subjectId, sessionDate: date, period },
    },
    select: {
      id: true,
      version: true,
      records: { select: { studentId: true, status: true } },
    },
  });

  const students = await prisma.student.findMany({
    // Also keep students who were marked but have since left the subject.
    where: session
      ? {
          OR: [
            enrolledStudentWhere(subjectId),
            { attendance: { some: { sessionId: session.id } } },
          ],
        }
      : enrolledStudentWhere(subjectId),
    select: { id: true, rollNumber: true, user: { select: { name: true } } },
    orderBy: { rollNumber: "asc" },
  });

  const statuses = new Map(
    session?.records.map((record) => [record.studentId, record.status]),
  );

  return NextResponse.json({
    session: session && { id: session.id, version: session.version },
    students: students.map((student) => ({
      id: student.id,
      rollNumber: student.rollNumber,
      name: student.user.name,
      status: statuses.get(student.id) ?? null,
    })),
  });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { subjectId, date, period, records } = await parseBody(
    request,
    createSchema,
  );
  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, subjectId);

  // A new class must cover exactly the students enrolled right now.
  const enrolled = await prisma.student.findMany({
    where: enrolledStudentWhere(subjectId),
    select: { id: true },
  });
  const enrolledIds = new Set(enrolled.map((student) => student.id));

  if (
    records.length !== enrolledIds.size ||
    !records.every((record) => enrolledIds.has(record.studentId))
  ) {
    throw new ApiError(
      409,
      "The student list has changed. Reload and mark every student.",
    );
  }

  try {
    const session = await prisma.$transaction(async (tx) => {
      const session = await tx.attendanceSession.create({
        data: { subjectId, sessionDate: date, period, createdById: user.id },
        select: { id: true, version: true },
      });

      const created = await tx.attendanceRecord.createManyAndReturn({
        data: records.map((record) => ({ ...record, sessionId: session.id })),
        select: { id: true, status: true },
      });

      await tx.attendanceAudit.createMany({
        data: created.map((record) => ({
          recordId: record.id,
          changedById: user.id,
          newStatus: record.status,
        })),
      });

      return session;
    });

    onlyStudents(request, [...enrolledIds]);
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    // The unique key (subject, date, period) also covers two saves at once.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ApiError(
        409,
        "Attendance for this date and period is already recorded. Reload to edit it.",
      );
    }

    throw error;
  }
});

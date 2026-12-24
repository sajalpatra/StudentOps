import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { groupSchema, requireSubject } from "./_schema";

// Either one student, or everyone in a department and semester. Here the admin
// chooses whom to enrol, so a studentId from the browser is expected.
const addSchema = z.union([z.object({ studentId: idSchema }), groupSchema], {
  error: "Choose a student, or a department and semester.",
});

export const GET = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const subject = await requireSubject(context.params);
  const enrollments = await prisma.enrollment.findMany({
    where: { subjectId: subject.id },
    select: {
      id: true,
      student: {
        select: {
          rollNumber: true,
          department: true,
          semester: true,
          user: { select: { name: true, isActive: true } },
        },
      },
    },
    orderBy: { student: { rollNumber: "asc" } },
  });

  return NextResponse.json({ subject, enrollments });
});

export const POST = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const subject = await requireSubject(context.params);
  const data = await parseBody(request, addSchema);

  // Deactivated students are never enrolled.
  const students = await prisma.student.findMany({
    where: {
      user: { isActive: true },
      ...("studentId" in data ? { id: data.studentId } : data),
    },
    select: { id: true },
  });

  if ("studentId" in data && students.length === 0) {
    throw new ApiError(404, "Active student not found.");
  }

  // skipDuplicates relies on the unique (studentId, subjectId) pair.
  const { count } = await prisma.enrollment.createMany({
    data: students.map(({ id }) => ({ studentId: id, subjectId: subject.id })),
    skipDuplicates: true,
  });

  return NextResponse.json({ matched: students.length, added: count });
});

// Bulk removal by department and semester. Attendance already taken is kept.
export const DELETE = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const subject = await requireSubject(context.params);
  const group = await parseBody(request, groupSchema);

  const { count } = await prisma.enrollment.deleteMany({
    where: { subjectId: subject.id, student: group },
  });

  return NextResponse.json({ removed: count });
});

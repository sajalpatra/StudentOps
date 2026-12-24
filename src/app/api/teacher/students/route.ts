import { NextResponse } from "next/server";
import { z } from "zod";
import { enrolledStudentWhere } from "@/components/teacher/queries";
import { idSchema, parseQuery, route } from "@/lib/api";
import { summarizeAttendance } from "@/lib/attendance";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireOwnSubject, requireTeacher } from "@/lib/teacher";

const querySchema = z.object({ subjectId: idSchema });

export const GET = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { subjectId } = parseQuery(request, querySchema);
  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, subjectId);

  const [students, totalAssignments] = await Promise.all([
    prisma.student.findMany({
      where: enrolledStudentWhere(subjectId),
      select: {
        id: true,
        rollNumber: true,
        semester: true,
        batch: true,
        user: { select: { name: true, email: true } },
        attendance: {
          where: { session: { subjectId } },
          select: { status: true },
        },
        submissions: {
          where: { status: "COMPLETED", assignment: { subjectId } },
          select: { id: true },
        },
      },
      orderBy: { rollNumber: "asc" },
    }),
    prisma.assignment.count({ where: { subjectId } }),
  ]);

  return NextResponse.json({
    totalAssignments,
    students: students.map(({ user, attendance, submissions, ...student }) => ({
      ...student,
      name: user.name,
      email: user.email,
      attendance: summarizeAttendance(attendance),
      completedAssignments: submissions.length,
    })),
  });
});

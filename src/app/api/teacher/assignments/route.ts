import { NextResponse } from "next/server";
import { assertNotPast, assignmentSchema } from "./schema";
import { idSchema, parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { enrolledStudentIds } from "@/lib/student";
import { requireOwnSubject, requireTeacher } from "@/lib/teacher";

const createSchema = assignmentSchema.extend({ subjectId: idSchema });

export const GET = route(async () => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const teacher = await requireTeacher(user);
  const assignments = await prisma.assignment.findMany({
    where: { subject: { teacherId: teacher.id } },
    select: {
      id: true,
      subjectId: true,
      title: true,
      description: true,
      dueDate: true,
      subject: {
        select: {
          code: true,
          name: true,
          enrollments: {
            where: { student: { user: { isActive: true } } },
            select: { studentId: true },
          },
        },
      },
      submissions: {
        where: { status: "COMPLETED" },
        select: { studentId: true },
      },
    },
    orderBy: [{ dueDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    assignments: assignments.map(({ subject, submissions, ...assignment }) => {
      const enrolled = new Set(
        subject.enrollments.map((enrollment) => enrollment.studentId),
      );

      return {
        ...assignment,
        subjectCode: subject.code,
        subjectName: subject.name,
        studentCount: enrolled.size,
        completed: submissions.filter((item) => enrolled.has(item.studentId))
          .length,
      };
    }),
  });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const data = await parseBody(request, createSchema);
  assertNotPast(data.dueDate);

  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, data.subjectId);

  const assignment = await prisma.assignment.create({
    data: { ...data, createdById: user.id },
    select: { id: true },
  });

  onlyStudents(request, await enrolledStudentIds(data.subjectId));
  return NextResponse.json({ assignment }, { status: 201 });
});

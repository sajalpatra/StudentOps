import { NextResponse } from "next/server";
import { z } from "zod";
import { assertNotPast, assignmentSchema } from "../schema";
import { enrolledStudentWhere } from "@/components/teacher/queries";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { toDateOnly } from "@/lib/dates";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { enrolledStudentIds } from "@/lib/student";
import { requireTeacher } from "@/lib/teacher";

const paramsSchema = z.object({ id: idSchema });

/** The assignment, only if it belongs to one of this teacher's subjects. */
async function findOwnAssignment(teacherId: string, id: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { id, subject: { teacherId } },
    select: { subjectId: true, dueDate: true },
  });

  if (!assignment) throw new ApiError(404, "Assignment not found.");

  return assignment;
}

/** Each enrolled student's progress. */
export const GET = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const teacher = await requireTeacher(user);
  const { subjectId } = await findOwnAssignment(teacher.id, id);

  const students = await prisma.student.findMany({
    where: enrolledStudentWhere(subjectId),
    select: {
      id: true,
      rollNumber: true,
      user: { select: { name: true } },
      submissions: {
        where: { assignmentId: id },
        select: {
          id: true,
          status: true,
          completedAt: true,
          answer: true,
          fileName: true,
          fileSize: true,
          grade: true,
          feedback: true,
        },
      },
    },
    orderBy: { rollNumber: "asc" },
  });

  return NextResponse.json({
    students: students.map((student) => {
      const work = student.submissions[0];
      // A draft stays private until it is turned in.
      const turnedIn = work?.status === "COMPLETED" ? work : null;

      return {
        id: student.id,
        rollNumber: student.rollNumber,
        name: student.user.name,
        // No submission row means the student has not started.
        status: work?.status ?? "TODO",
        completedAt: work?.completedAt ?? null,
        submissionId: turnedIn?.id ?? null,
        answer: turnedIn?.answer ?? null,
        fileName: turnedIn?.fileName ?? null,
        fileSize: turnedIn?.fileSize ?? null,
        grade: turnedIn?.grade ?? null,
        feedback: turnedIn?.feedback ?? null,
      };
    }),
  });
});

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, assignmentSchema);
  const teacher = await requireTeacher(user);
  const current = await findOwnAssignment(teacher.id, id);

  // Only a changed deadline has to be in the future.
  if (toDateOnly(data.dueDate) !== toDateOnly(current.dueDate)) {
    assertNotPast(data.dueDate);
  }

  await prisma.assignment.update({
    where: { id, subject: { teacherId: teacher.id } },
    data,
    select: { id: true },
  });

  onlyStudents(request, await enrolledStudentIds(current.subjectId));
  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const teacher = await requireTeacher(user);
  const { subjectId } = await findOwnAssignment(teacher.id, id);

  const { count } = await prisma.assignment.deleteMany({
    where: { id, subject: { teacherId: teacher.id } },
  });
  if (count === 0) throw new ApiError(404, "Assignment not found.");

  onlyStudents(request, await enrolledStudentIds(subjectId));
  return NextResponse.json({ success: true });
});

// Grading. A grade locks the work; no grade sends it back to the student.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";

const paramsSchema = z.object({ id: idSchema, studentId: idSchema });
const bodySchema = z.object({
  grade: z
    .number("Enter a grade from 0 to 100.")
    .int("Enter a whole number.")
    .min(0, "Enter a grade from 0 to 100.")
    .max(100, "Enter a grade from 0 to 100.")
    .nullable(),
  feedback: z.string().trim().max(2000),
});

export const PUT = route<{ id: string; studentId: string }>(
  async (request, context) => {
    const { user, denied } = await authorize("TEACHER");
    if (denied) return denied;

    const { id, studentId } = await parseParams(context.params, paramsSchema);
    const { grade, feedback } = await parseBody(request, bodySchema);
    if (grade === null && !feedback) {
      throw new ApiError(400, "Say what the student should change.");
    }

    const teacher = await requireTeacher(user);
    const assignment = await prisma.assignment.findFirst({
      where: { id, subject: { teacherId: teacher.id } },
      select: { subjectId: true },
    });
    if (!assignment) throw new ApiError(404, "Assignment not found.");

    const { count } = await prisma.assignmentSubmission.updateMany({
      where: {
        assignmentId: id,
        studentId,
        status: "COMPLETED",
        student: { enrollments: { some: { subjectId: assignment.subjectId } } },
      },
      data:
        grade === null
          ? {
              status: "IN_PROGRESS",
              completedAt: null,
              grade: null,
              gradedAt: null,
              feedback,
            }
          : { grade, gradedAt: new Date(), feedback: feedback || null },
    });
    if (count === 0) {
      throw new ApiError(409, "This student has not turned the work in.");
    }

    onlyStudents(request, [studentId]);
    return NextResponse.json({ success: true });
  },
);

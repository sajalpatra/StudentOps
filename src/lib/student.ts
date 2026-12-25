// The signed-in student's profile. It takes the session user, so an id sent by
// the browser can never be used by mistake.

import { ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export function getStudentProfile(user: SessionUser) {
  return prisma.student.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      rollNumber: true,
      department: true,
      batch: true,
      semester: true,
    },
  });
}

/** For route handlers: throws 403 if the user has no student profile. */
export async function requireStudent(user: SessionUser) {
  const student = await getStudentProfile(user);

  if (!student) throw new ApiError(403, "Student profile not found.");

  return student;
}

/** Everyone enrolled in a subject, e.g. to tell only them about a change. */
export async function enrolledStudentIds(subjectId: string) {
  const enrollments = await prisma.enrollment.findMany({
    where: { subjectId },
    select: { studentId: true },
  });

  return enrollments.map((enrollment) => enrollment.studentId);
}

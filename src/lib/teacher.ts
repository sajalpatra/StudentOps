// The signed-in teacher's profile and subject ownership.

import { ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export function getTeacherProfile(user: SessionUser) {
  return prisma.teacher.findUnique({
    where: { userId: user.id },
    select: { id: true, employeeId: true, department: true },
  });
}

/** For route handlers: throws 403 if the user has no teacher profile. */
export async function requireTeacher(user: SessionUser) {
  const teacher = await getTeacherProfile(user);

  if (!teacher) throw new ApiError(403, "Teacher profile not found.");

  return teacher;
}

/**
 * Throws unless this teacher teaches the subject. It answers 404, so a teacher
 * cannot find out which other subject ids exist.
 * teacherId must come from requireTeacher(), never from the request.
 */
export async function requireOwnSubject(teacherId: string, subjectId: string) {
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, teacherId },
    select: { id: true, code: true, name: true, credits: true },
  });

  if (!subject) throw new ApiError(404, "Subject not found.");

  return subject;
}

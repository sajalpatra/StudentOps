// Server-only queries shared by the teacher pages and APIs.

import type { Prisma } from "@prisma/client";
import type { SubjectOption } from "@/components/teacher/types";
import type { SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTeacherProfile } from "@/lib/teacher";

/** Students currently taking a subject. Deactivated accounts are left out. */
export function enrolledStudentWhere(
  subjectId: string,
): Prisma.StudentWhereInput {
  return { user: { isActive: true }, enrollments: { some: { subjectId } } };
}

/** The signed-in teacher's subjects, or null if there is no teacher profile. */
export async function getPageSubjects(
  user: SessionUser,
): Promise<SubjectOption[] | null> {
  const teacher = await getTeacherProfile(user);
  if (!teacher) return null;

  return prisma.subject.findMany({
    where: { teacherId: teacher.id },
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });
}

/** The ?subject= of a page URL, but only if it is one of the teacher's own. */
export function pickSubject(
  subjects: SubjectOption[],
  requested: string | string[] | undefined,
): string | null {
  return subjects.find((subject) => subject.id === requested)?.id ?? null;
}

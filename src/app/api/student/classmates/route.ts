import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";

// Privacy rule: a student may learn another student's name and which subjects
// they share. Never add email, roll number, attendance or ids to this response.
export const GET = route(async () => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const me = await requireStudent(user);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      subject: { enrollments: { some: { studentId: me.id } } },
      studentId: { not: me.id },
      student: { user: { isActive: true } },
    },
    select: {
      studentId: true,
      student: { select: { user: { select: { name: true } } } },
      subject: { select: { name: true } },
    },
    orderBy: [
      { student: { user: { name: "asc" } } },
      { subject: { name: "asc" } },
    ],
  });

  // One entry per student. The id only groups the rows and is not sent.
  const classmates = new Map<string, { name: string; subjects: string[] }>();

  for (const { studentId, student, subject } of enrollments) {
    const entry = classmates.get(studentId) ?? {
      name: student.user.name,
      subjects: [],
    };
    entry.subjects.push(subject.name);
    classmates.set(studentId, entry);
  }

  return NextResponse.json({ classmates: [...classmates.values()] });
});

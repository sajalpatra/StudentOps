// A student enrolls themselves with the code their teacher shared. The student
// always comes from the session, so nobody can enroll someone else.

import { NextResponse } from "next/server";
import { z } from "zod";
import { tooManyRequests } from "@/app/api/auth/shared";
import { ApiError, parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { cleanJoinCode } from "@/lib/join-code";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { hitRateLimit, refundRateLimit } from "@/lib/rate-limit";
import { enrolledStudentIds, requireStudent } from "@/lib/student";

// Stops someone trying codes until one works.
const ATTEMPT_LIMIT = { limit: 10, windowMs: 15 * 60 * 1000 };

const bodySchema = z.object({
  code: z
    .string()
    .max(40, "That code is too long.")
    .transform(cleanJoinCode)
    .pipe(z.string().min(1, "Enter the code.")),
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { code } = await parseBody(request, bodySchema);
  const student = await requireStudent(user);

  const attemptKey = `join:${user.id}`;
  const retryAfter = hitRateLimit(attemptKey, ATTEMPT_LIMIT);
  if (retryAfter) return tooManyRequests(retryAfter);

  const subject = await prisma.subject.findUnique({
    where: { joinCode: code },
    select: { id: true, name: true },
  });
  if (!subject) {
    throw new ApiError(404, "No course has this code. Check it with your teacher.", {
      code: ["Check the code."],
    });
  }
  // Only wrong codes count towards the limit.
  refundRateLimit(attemptKey);

  // The unique (studentId, subjectId) pair also covers a double click.
  const { count } = await prisma.enrollment.createMany({
    data: [{ studentId: student.id, subjectId: subject.id }],
    skipDuplicates: true,
  });
  if (count === 0) {
    throw new ApiError(409, `You are already in ${subject.name}.`);
  }

  onlyStudents(request, await enrolledStudentIds(subject.id));
  return NextResponse.json({ subject: { name: subject.name } }, { status: 201 });
});

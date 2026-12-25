// The code students use to join one of the teacher's own subjects.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { createJoinCode } from "@/lib/join-code";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";

const paramsSchema = z.object({ id: idSchema });

async function saveCode(
  teacherId: string,
  subjectId: string,
  joinCode: string | null,
) {
  // The owner is part of the query: another teacher's subject is not found.
  const { count } = await prisma.subject.updateMany({
    where: { id: subjectId, teacherId },
    data: { joinCode },
  });
  if (count === 0) throw new ApiError(404, "Subject not found.");
}

/** A new code. The old one stops working; students already in stay in. */
export const POST = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const teacher = await requireTeacher(user);
  const joinCode = createJoinCode();
  await saveCode(teacher.id, id, joinCode);

  // No student's screen shows the code.
  onlyStudents(request, []);
  return NextResponse.json({ joinCode });
});

/** Turns joining off. */
export const DELETE = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const teacher = await requireTeacher(user);
  await saveCode(teacher.id, id, null);

  onlyStudents(request, []);
  return NextResponse.json({ success: true });
});

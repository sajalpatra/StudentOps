import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertActiveTeacher, assertCodeFree, subjectSchema } from "../_schema";

const paramsSchema = z.object({ id: idSchema });

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, subjectSchema);

  const subject = await prisma.subject.findUnique({
    where: { id },
    select: { teacherId: true },
  });
  if (!subject) throw new ApiError(404, "Subject not found.");

  await assertCodeFree(data.code, id);
  if (data.teacherId && data.teacherId !== subject.teacherId) {
    await assertActiveTeacher(data.teacherId);
  }

  await prisma.subject.update({ where: { id }, data, select: { id: true } });

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);

  // The "unused" rule is part of the delete, so academic records are never
  // removed by the database cascade. Enrollments are removed with the subject.
  const { count } = await prisma.subject.deleteMany({
    where: { id, sessions: { none: {} }, assignments: { none: {} } },
  });

  if (count === 0) {
    const exists = await prisma.subject.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new ApiError(404, "Subject not found.");

    throw new ApiError(
      409,
      "This subject has attendance or assignments, so it cannot be deleted.",
    );
  }

  return NextResponse.json({ success: true });
});

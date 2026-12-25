import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import { taskSchema } from "../_schema";

const paramsSchema = z.object({ id: idSchema });

// Any subset of the fields, e.g. only { status } when ticking a task off.
const updateSchema = taskSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Nothing to update.");

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, updateSchema);
  const student = await requireStudent(user);

  // The owner is part of the query: another student's task is simply not found.
  const { count } = await prisma.task.updateMany({
    where: { id, studentId: student.id },
    data,
  });
  if (count === 0) throw new ApiError(404, "Task not found.");

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const student = await requireStudent(user);

  const { count } = await prisma.task.deleteMany({
    where: { id, studentId: student.id },
  });
  if (count === 0) throw new ApiError(404, "Task not found.");

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

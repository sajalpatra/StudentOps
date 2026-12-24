import { NextResponse } from "next/server";
import { z } from "zod";
import { noticeSchema } from "../schema";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";

const paramsSchema = z.object({ id: idSchema });

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const data = await parseBody(request, noticeSchema);
  const teacher = await requireTeacher(user);

  // Ownership is part of the query: someone else's notice is simply not found.
  const { count } = await prisma.notice.updateMany({
    where: { id, authorId: user.id, departmentCode: teacher.department },
    data,
  });
  if (count === 0) throw new ApiError(404, "Notice not found.");

  return NextResponse.json({ success: true });
});

export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  await requireTeacher(user);

  const { count } = await prisma.notice.deleteMany({
    where: { id, authorId: user.id },
  });
  if (count === 0) throw new ApiError(404, "Notice not found.");

  return NextResponse.json({ success: true });
});

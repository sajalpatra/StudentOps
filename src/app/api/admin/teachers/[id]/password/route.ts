import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { resetPasswordSchema, setTemporaryPassword } from "../../../_lib";

export const PUT = route<{ id: string }>(async (request, context) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { password } = await parseBody(request, resetPasswordSchema);

  // The role filter means this can never reset an admin's password.
  const teacher = await prisma.teacher.findFirst({
    where: { id, user: { role: "TEACHER" } },
    select: { user: { select: { id: true, email: true } } },
  });
  if (!teacher) throw new ApiError(404, "Teacher not found.");

  await setTemporaryPassword(teacher.user, password);

  return NextResponse.json({ success: true });
});

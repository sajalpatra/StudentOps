import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartment, assertNotSelf } from "../../_lib";
import { assertTeacherUnique, teacherFields } from "../_schema";

const updateSchema = z
  .object(teacherFields)
  .extend({ isActive: z.boolean() })
  .partial();

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { name, email, employeeId, department, isActive } = await parseBody(
    request,
    updateSchema,
  );

  const teacher = await prisma.teacher.findFirst({
    where: { id, user: { pendingApproval: false } },
    select: {
      id: true,
      userId: true,
      department: true,
      user: { select: { email: true } },
    },
  });
  if (!teacher) throw new ApiError(404, "Teacher not found.");

  if (isActive === false) assertNotSelf(user.id, teacher.userId);
  await assertTeacherUnique({ email, employeeId }, teacher);

  // An unchanged department is not written again (it may be an old value).
  const newDepartment =
    department === teacher.department ? undefined : department;

  await prisma.$transaction(async (tx) => {
    if (newDepartment) await assertDepartment(tx, newDepartment);
    if (email && email !== teacher.user.email) {
      // Links already sent went to the old address.
      await tx.accountToken.deleteMany({ where: { userId: teacher.userId } });
    }

    await tx.teacher.update({
      where: { id },
      data: {
        employeeId,
        department: newDepartment,
        user: {
          update: {
            name,
            email,
            isActive,
            // The old Google connection belonged to the old address.
            googleId: email && email !== teacher.user.email ? null : undefined,
          },
        },
      },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true });
});

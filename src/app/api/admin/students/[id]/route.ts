import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertBatch, assertDepartment, assertNotSelf } from "../../_lib";

// Every field is optional: the edit form and the activate button share this.
const updateSchema = z.object({
  department: z.string().trim().min(1, "Choose a department.").max(80).optional(),
  batch: z.string().trim().min(1, "Choose a batch.").max(30).optional(),
  semester: z.number().int().min(1).max(12).optional(),
  isActive: z.boolean().optional(),
});

export const PATCH = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { isActive, ...data } = await parseBody(request, updateSchema);

  const student = await prisma.student.findUnique({
    where: { id },
    select: { userId: true, department: true, batch: true },
  });
  if (!student) throw new ApiError(404, "Student not found.");

  if (isActive === false) assertNotSelf(user.id, student.userId);

  // An old value that is not in the lists may stay; a new one must be in them.
  // Unchanged values are not written again, so a rename made meanwhile is kept.
  const department =
    data.department === student.department ? undefined : data.department;
  const batch = data.batch === student.batch ? undefined : data.batch;

  await prisma.$transaction(async (tx) => {
    if (department) await assertDepartment(tx, department);
    if (batch) await assertBatch(tx, batch);

    await tx.student.update({
      where: { id },
      data: {
        department,
        batch,
        semester: data.semester,
        user: isActive === undefined ? undefined : { update: { isActive } },
      },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true });
});

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseBody, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import { assignmentVisibilityWhere } from "@/lib/visibility";

const statusSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED"]),
});

/** Sets the signed-in student's own progress on an assignment. */
export const PUT = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const { status } = await parseBody(request, statusSchema);
  const student = await requireStudent(user);

  // Only assignments of enrolled subjects can be found.
  const assignment = await prisma.assignment.findFirst({
    where: { AND: [assignmentVisibilityWhere(student.id), { id }] },
    select: {
      submissions: {
        where: { studentId: student.id },
        select: { completedAt: true },
      },
    },
  });
  if (!assignment) throw new ApiError(404, "Assignment not found.");

  // Saving "completed" twice must not move the time it was first completed.
  const completedAt =
    status === "COMPLETED"
      ? (assignment.submissions[0]?.completedAt ?? new Date())
      : null;

  await prisma.assignmentSubmission.upsert({
    where: {
      assignmentId_studentId: { assignmentId: id, studentId: student.id },
    },
    create: { assignmentId: id, studentId: student.id, status, completedAt },
    update: { status, completedAt },
    select: { id: true },
  });

  return NextResponse.json({ success: true });
});

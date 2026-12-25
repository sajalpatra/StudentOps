// Turning work in, and taking it back. The student always comes from the
// session, so nobody can turn in or change another student's work.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import {
  fileProblem,
  MAX_ANSWER_LENGTH,
  MAX_FILE_BYTES,
  safeFileName,
} from "@/lib/submissions";
import { assignmentVisibilityWhere } from "@/lib/visibility";

const paramsSchema = z.object({ id: idSchema });

/** The student's submission, for an assignment of a subject they are in. */
async function findWork(studentId: string, assignmentId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: {
      AND: [assignmentVisibilityWhere(studentId), { id: assignmentId }],
    },
    select: {
      submissions: {
        where: { studentId },
        select: { status: true, gradedAt: true },
      },
    },
  });
  if (!assignment) throw new ApiError(404, "Assignment not found.");

  const submission = assignment.submissions[0];
  if (submission?.gradedAt) {
    throw new ApiError(409, "This work is already graded.");
  }

  return submission;
}

/** Turn in. With no answer and no file this is "mark as done". */
export const POST = route<{ id: string }>(async (request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  // Refused before the upload is read into memory.
  if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES + 100_000) {
    throw new ApiError(413, "The file is larger than 5 MB.");
  }

  const { id } = await parseParams(context.params, paramsSchema);
  const student = await requireStudent(user);

  const form = await request.formData().catch(() => {
    throw new ApiError(400, "Invalid upload.");
  });
  const answer = String(form.get("answer") ?? "").trim();
  if (answer.length > MAX_ANSWER_LENGTH) {
    throw new ApiError(400, "The answer is too long.");
  }

  const upload = form.get("file");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  const problem = file && fileProblem(file);
  if (problem) throw new ApiError(400, problem);

  const current = await findWork(student.id, id);
  if (current?.status === "COMPLETED") {
    throw new ApiError(409, "Already turned in. Unsubmit it to make changes.");
  }

  // Without a new file, the earlier one stays unless it was removed.
  const fileFields = file
    ? {
        fileName: safeFileName(file.name),
        fileSize: file.size,
        fileData: new Uint8Array(await file.arrayBuffer()),
      }
    : form.get("removeFile") === "1"
      ? { fileName: null, fileSize: null, fileData: null }
      : {};

  const data = {
    status: "COMPLETED" as const,
    completedAt: new Date(),
    answer: answer || null,
    // Old feedback was about the earlier version.
    feedback: null,
    ...fileFields,
  };

  await prisma.assignmentSubmission.upsert({
    where: {
      assignmentId_studentId: { assignmentId: id, studentId: student.id },
    },
    create: { assignmentId: id, studentId: student.id, ...data },
    update: data,
    select: { id: true },
  });

  return NextResponse.json({ success: true });
});

/** Unsubmit, keeping the answer and file so they can be changed. */
export const DELETE = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { id } = await parseParams(context.params, paramsSchema);
  const student = await requireStudent(user);
  await findWork(student.id, id);

  await prisma.assignmentSubmission.updateMany({
    where: { assignmentId: id, studentId: student.id },
    data: { status: "IN_PROGRESS", completedAt: null },
  });

  return NextResponse.json({ success: true });
});

// The only way to read an uploaded file: by its student, or by the teacher of
// the subject once it is turned in.

import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, idSchema, parseParams, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

export const GET = route<{ id: string }>(async (_request, context) => {
  const { user, denied } = await authorize("STUDENT", "TEACHER");
  if (denied) return denied;

  const { id } = await parseParams(context.params, z.object({ id: idSchema }));
  const submission = await prisma.assignmentSubmission.findFirst({
    where:
      user.role === "STUDENT"
        ? { id, student: { userId: user.id } }
        : {
            id,
            status: "COMPLETED",
            assignment: { subject: { teacher: { userId: user.id } } },
          },
    select: { fileName: true, fileData: true },
  });

  if (!submission?.fileData || !submission.fileName) {
    throw new ApiError(404, "File not found.");
  }

  // Always a download, never shown as a page: an uploaded file must not be
  // able to run anything on this site.
  return new NextResponse(new Uint8Array(submission.fileData), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(submission.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});

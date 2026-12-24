import { z } from "zod";
import { ApiError, idSchema, parseParams } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const groupSchema = z.object({
  department: z.string().trim().min(1, "Choose a department.").max(80),
  semester: z.number().int().min(1).max(12),
});

/** Reads the subject id from the URL and makes sure the subject exists. */
export async function requireSubject(params: Promise<unknown>) {
  const { id } = await parseParams(params, z.object({ id: idSchema }));

  const subject = await prisma.subject.findUnique({
    where: { id },
    select: { id: true, code: true, name: true },
  });
  if (!subject) throw new ApiError(404, "Subject not found.");

  return subject;
}

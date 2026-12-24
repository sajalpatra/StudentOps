import { z } from "zod";
import { ApiError, idSchema } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const subjectSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,15}$/, "Use 2-15 letters, numbers or hyphens."),
  name: z.string().trim().min(2, "Enter the subject name.").max(120),
  credits: z.number("Enter the credits.").int().min(1).max(10),
  teacherId: idSchema.nullable(),
});

/** A newly assigned teacher must exist and be active. */
export async function assertActiveTeacher(teacherId: string) {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, user: { isActive: true } },
    select: { id: true },
  });

  if (!teacher) {
    throw new ApiError(400, "Choose an active teacher.", {
      teacherId: ["This teacher is not available."],
    });
  }
}

export async function assertCodeFree(code: string, subjectId?: string) {
  const taken = await prisma.subject.findFirst({
    where: {
      code: { equals: code, mode: "insensitive" },
      id: subjectId ? { not: subjectId } : undefined,
    },
    select: { id: true },
  });

  if (taken) {
    throw new ApiError(409, "That subject code is already in use.", {
      code: ["Already in use."],
    });
  }
}

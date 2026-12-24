import { z } from "zod";
import { ApiError, type FieldErrors } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const teacherFields = {
  name: z.string().trim().min(2, "Enter the full name.").max(80),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email.").max(254)),
  employeeId: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, "Enter an employee ID.")
    .max(30),
  department: z.string().trim().min(1, "Choose a department.").max(80),
};

/** Gives a field error instead of the general "already exists" message. */
export async function assertTeacherUnique(
  values: { email?: string; employeeId?: string },
  current?: { id: string; userId: string },
) {
  const details: FieldErrors = {};

  // The insensitive filter is an ILIKE, where "_" and "%" are wildcards, so
  // each match is compared again.
  if (values.email) {
    const matches = await prisma.user.findMany({
      where: {
        email: { equals: values.email, mode: "insensitive" },
        id: current ? { not: current.userId } : undefined,
      },
      select: { email: true },
    });
    if (matches.some((m) => m.email.toLowerCase() === values.email)) {
      details.email = ["This email is already in use."];
    }
  }

  if (values.employeeId) {
    const matches = await prisma.teacher.findMany({
      where: {
        employeeId: { equals: values.employeeId, mode: "insensitive" },
        id: current ? { not: current.id } : undefined,
      },
      select: { employeeId: true },
    });
    if (matches.some((m) => m.employeeId.toUpperCase() === values.employeeId)) {
      details.employeeId = ["This employee ID is already in use."];
    }
  }

  if (Object.keys(details).length > 0) {
    throw new ApiError(409, "A teacher with these details already exists.", details);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import type { ProfileData } from "@/components/student/types";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";

// Only the name can change. Zod drops any other field that is sent.
const updateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter at least 2 characters.")
    .max(80, "Keep your name under 80 characters."),
});

export const GET = route(async () => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const department = await prisma.department.findUnique({
    where: { code: student.department },
    select: { name: true },
  });

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { emailAlerts: true },
  });

  const profile: ProfileData = {
    name: user.name,
    email: user.email,
    rollNumber: student.rollNumber,
    department: student.department,
    departmentName: department?.name ?? null,
    batch: student.batch,
    semester: student.semester,
    emailAlerts: account?.emailAlerts ?? true,
  };

  return NextResponse.json({ profile });
});

export const PATCH = route(async (request) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const { name } = await parseBody(request, updateSchema);

  const student = await requireStudent(user);

  await prisma.user.update({
    where: { id: user.id },
    data: { name },
    select: { id: true },
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ success: true });
});

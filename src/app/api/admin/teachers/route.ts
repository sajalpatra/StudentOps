import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { BCRYPT_ROUNDS, newPasswordSchema } from "@/app/api/auth/shared";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartment } from "../_lib";
import { assertTeacherUnique, teacherFields } from "./_schema";

const createSchema = z.object({
  ...teacherFields,
  password: newPasswordSchema,
});

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const teachers = await prisma.teacher.findMany({
    where: { user: { pendingApproval: false } },
    select: {
      id: true,
      employeeId: true,
      department: true,
      user: { select: { name: true, email: true, isActive: true } },
      _count: { select: { subjects: true } },
    },
    orderBy: { user: { name: "asc" } },
  });

  return NextResponse.json({ teachers });
});

export const POST = route(async (request) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const { name, email, employeeId, department, password } = await parseBody(
    request,
    createSchema,
  );

  await assertTeacherUnique({ email, employeeId });
  const passwordHash = await hash(password, BCRYPT_ROUNDS);

  await prisma.$transaction(async (tx) => {
    await assertDepartment(tx, department);
    await tx.user.create({
      data: {
        name,
        email,
        password: passwordHash,
        role: "TEACHER",
        // The admin vouches for the address.
        emailVerifiedAt: new Date(),
        teacher: { create: { employeeId, department } },
      },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true }, { status: 201 });
});

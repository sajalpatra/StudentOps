import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertActiveTeacher, assertCodeFree, subjectSchema } from "./_schema";

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const subjects = await prisma.subject.findMany({
    select: {
      id: true,
      code: true,
      name: true,
      credits: true,
      teacherId: true,
      teacher: { select: { user: { select: { name: true } } } },
      _count: {
        select: { enrollments: true, sessions: true, assignments: true },
      },
    },
    orderBy: { code: "asc" },
  });

  return NextResponse.json({ subjects });
});

export const POST = route(async (request) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const data = await parseBody(request, subjectSchema);
  await assertCodeFree(data.code);
  if (data.teacherId) await assertActiveTeacher(data.teacherId);

  await prisma.subject.create({ data, select: { id: true } });

  return NextResponse.json({ success: true }, { status: 201 });
});

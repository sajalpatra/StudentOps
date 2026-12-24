import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartment } from "../_lib";
import { noticeSchema } from "./_schema";

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const notices = await prisma.notice.findMany({
    select: {
      id: true,
      title: true,
      body: true,
      departmentCode: true,
      createdAt: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ notices });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("ADMIN");
  if (denied) return denied;

  const data = await parseBody(request, noticeSchema);
  await prisma.$transaction(async (tx) => {
    if (data.departmentCode) {
      await assertDepartment(tx, data.departmentCode, "departmentCode");
    }
    await tx.notice.create({
      data: { ...data, authorId: user.id },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true }, { status: 201 });
});

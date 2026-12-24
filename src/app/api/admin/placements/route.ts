import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartments, placementSchema } from "./_schema";

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const placements = await prisma.placement.findMany({
    select: {
      id: true,
      company: true,
      role: true,
      description: true,
      eligibility: true,
      minSemester: true,
      departmentCodes: true,
      deadline: true,
      applyUrl: true,
    },
    orderBy: { deadline: "desc" },
    take: 100,
  });

  return NextResponse.json({ placements });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("ADMIN");
  if (denied) return denied;

  const data = await parseBody(request, placementSchema);
  await prisma.$transaction(async (tx) => {
    await assertDepartments(tx, data.departmentCodes);
    await tx.placement.create({
      data: { ...data, createdById: user.id },
      select: { id: true },
    });
  });

  return NextResponse.json({ success: true }, { status: 201 });
});

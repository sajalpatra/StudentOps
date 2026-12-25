import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { assertDepartments, placementSchema } from "./_schema";

export const GET = route(async () => {
  const { denied } = await authorize("ADMIN", "PLACEMENT");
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
      applications: { select: { status: true, registeredAt: true } },
    },
    orderBy: { deadline: "desc" },
    take: 100,
  });

  // Only counts here. Who registered is a separate request, and what students
  // merely track is never tied to a name.
  return NextResponse.json({
    placements: placements.map(({ applications, ...placement }) => ({
      ...placement,
      registered: applications.filter((item) => item.registeredAt).length,
      tracking: applications.reduce<Record<string, number>>(
        (counts, { status }) => {
          counts[status] = (counts[status] ?? 0) + 1;
          return counts;
        },
        {},
      ),
    })),
  });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("ADMIN", "PLACEMENT");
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

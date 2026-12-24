import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { countDepartmentUse } from "../departments/_usage";

// Departments and batches with how much each is used. Forms across the admin
// pages also use this as their list of choices.
export const GET = route(async () => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const [departments, batches, batchUse] = await Promise.all([
    prisma.department.findMany({
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.batch.findMany({
      select: { id: true, name: true },
      orderBy: { name: "desc" },
    }),
    prisma.student.groupBy({ by: ["batch"], _count: { _all: true } }),
  ]);

  return NextResponse.json({
    departments: await Promise.all(
      departments.map(async (department) => ({
        ...department,
        ...(await countDepartmentUse(department.code)),
      })),
    ),
    batches: batches.map((batch) => ({
      ...batch,
      students:
        batchUse.find((row) => row.batch === batch.name)?._count._all ?? 0,
    })),
  });
});

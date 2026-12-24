import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema, parseQuery, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 10;

const querySchema = z.object({
  search: z.string().trim().max(100).optional(),
  department: z.string().trim().max(80).optional(),
  batch: z.string().trim().max(30).optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  status: z.enum(["active", "inactive"]).optional(),
  // Leaves out students already enrolled in this subject.
  notInSubject: idSchema.optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});

export const GET = route(async (request) => {
  const { denied } = await authorize("ADMIN");
  if (denied) return denied;

  const query = parseQuery(request, querySchema);
  const contains = { contains: query.search, mode: "insensitive" as const };

  const where: Prisma.StudentWhereInput = {
    department: query.department,
    batch: query.batch,
    semester: query.semester,
    user: query.status ? { isActive: query.status === "active" } : undefined,
    enrollments: query.notInSubject
      ? { none: { subjectId: query.notInSubject } }
      : undefined,
    OR: query.search
      ? [
          { rollNumber: contains },
          { user: { name: contains } },
          { user: { email: contains } },
        ]
      : undefined,
  };

  const [total, students] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      select: {
        id: true,
        rollNumber: true,
        department: true,
        batch: true,
        semester: true,
        user: { select: { name: true, email: true, isActive: true } },
      },
      orderBy: { rollNumber: "asc" },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);

  return NextResponse.json({
    students,
    total,
    page: query.page,
    pageSize: PAGE_SIZE,
  });
});

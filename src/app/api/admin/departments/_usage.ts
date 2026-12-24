// Department codes are stored as plain text on other records (no foreign key),
// so "is it used?" has to be counted here.

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// One query at a time: inside a transaction they share a single connection.
export async function countDepartmentUse(
  code: string,
  db: Prisma.TransactionClient = prisma,
) {
  const students = await db.student.count({ where: { department: code } });
  const teachers = await db.teacher.count({ where: { department: code } });
  const notices = await db.notice.count({ where: { departmentCode: code } });
  const placements = await db.placement.count({
    where: { departmentCodes: { has: code } },
  });

  return { students, teachers, notices, placements };
}

export async function isDepartmentUsed(
  code: string,
  db: Prisma.TransactionClient,
) {
  const use = await countDepartmentUse(code, db);

  return Object.values(use).some((count) => count > 0);
}

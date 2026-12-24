// What a user may see. To add your own filters, combine with AND so that a
// second OR cannot overwrite these:
//   where: { AND: [noticeVisibilityWhere(department), myFilters] }

import type { Prisma } from "@prisma/client";

/** College-wide notices and notices for this department. */
export function noticeVisibilityWhere(
  department: string,
): Prisma.NoticeWhereInput {
  return { OR: [{ departmentCode: null }, { departmentCode: department }] };
}

/** Placements open to every department (empty list) or to this one. */
export function placementVisibilityWhere(
  department: string,
): Prisma.PlacementWhereInput {
  return {
    OR: [
      { departmentCodes: { isEmpty: true } },
      { departmentCodes: { has: department } },
    ],
  };
}

/** Assignments of the subjects this student is enrolled in. */
export function assignmentVisibilityWhere(
  studentId: string,
): Prisma.AssignmentWhereInput {
  return { subject: { enrollments: { some: { studentId } } } };
}

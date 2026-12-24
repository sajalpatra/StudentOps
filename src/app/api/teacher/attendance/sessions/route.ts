import { NextResponse } from "next/server";
import { z } from "zod";
import { idSchema, parseQuery, route } from "@/lib/api";
import { summarizeAttendance } from "@/lib/attendance";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireOwnSubject, requireTeacher } from "@/lib/teacher";

const querySchema = z.object({ subjectId: idSchema });

export const GET = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const { subjectId } = parseQuery(request, querySchema);
  const teacher = await requireTeacher(user);
  await requireOwnSubject(teacher.id, subjectId);

  const sessions = await prisma.attendanceSession.findMany({
    where: { subjectId },
    select: {
      id: true,
      sessionDate: true,
      period: true,
      records: { select: { status: true } },
    },
    orderBy: [{ sessionDate: "desc" }, { period: "desc" }],
    take: 30,
  });

  return NextResponse.json({
    sessions: sessions.map(({ records, ...session }) => ({
      ...session,
      ...summarizeAttendance(records),
    })),
  });
});

import { NextResponse } from "next/server";
import type { DashboardData } from "@/components/student/types";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import {
  getAssignments,
  getAttendance,
  getNotices,
  getPlacements,
  taskSelect,
  toTaskItem,
} from "../_lib/data";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const openTasks = {
    studentId: student.id,
    status: { not: "COMPLETED" as const },
  };

  const [attendance, assignments, tasks, taskCount, notices, placements] =
    await Promise.all([
      getAttendance(student.id),
      getAssignments(student.id),
      prisma.task.findMany({
        where: openTasks,
        select: taskSelect,
        orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
        take: 5,
      }),
      prisma.task.count({ where: openTasks }),
      getNotices(student.department, 3),
      getPlacements(student),
    ]);

  const pending = assignments.filter((item) => item.status !== "COMPLETED");

  const data: DashboardData = {
    name: user.name,
    student: {
      rollNumber: student.rollNumber,
      department: student.department,
      batch: student.batch,
      semester: student.semester,
    },
    overall: attendance.overall,
    subjects: attendance.subjects,
    pendingTaskCount: taskCount,
    pendingAssignmentCount: pending.length,
    tasks: tasks.map(toTaskItem),
    assignments: pending.slice(0, 5),
    notices,
    placements: placements.filter((item) => !item.closed).slice(0, 3),
  };

  return NextResponse.json(data);
});

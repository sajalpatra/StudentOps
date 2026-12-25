import { NextResponse } from "next/server";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { onlyStudents } from "@/lib/live";
import { prisma } from "@/lib/prisma";
import { requireStudent } from "@/lib/student";
import { taskSelect, toTaskItem } from "../_lib/data";
import { taskSchema } from "./_schema";

export const GET = route(async () => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const tasks = await prisma.task.findMany({
    where: { studentId: student.id },
    select: taskSelect,
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ tasks: tasks.map(toTaskItem) });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const data = await parseBody(request, taskSchema);
  const student = await requireStudent(user);

  const task = await prisma.task.create({
    data: { ...data, studentId: student.id },
    select: taskSelect,
  });

  onlyStudents(request, [student.id]);
  return NextResponse.json({ task: toTaskItem(task) }, { status: 201 });
});

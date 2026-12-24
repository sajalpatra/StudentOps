import { NextResponse } from "next/server";
import { noticeSchema } from "./schema";
import { parseBody, route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { prisma } from "@/lib/prisma";
import { requireTeacher } from "@/lib/teacher";
import { noticeVisibilityWhere } from "@/lib/visibility";

export const GET = route(async () => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const teacher = await requireTeacher(user);
  const notices = await prisma.notice.findMany({
    // Own notices stay listed even after a change of department.
    where: {
      OR: [noticeVisibilityWhere(teacher.department), { authorId: user.id }],
    },
    select: {
      id: true,
      title: true,
      body: true,
      departmentCode: true,
      authorId: true,
      createdAt: true,
      author: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    department: teacher.department,
    notices: notices.map(({ authorId, author, ...notice }) => ({
      ...notice,
      authorName: author?.name ?? null,
      canEdit:
        authorId === user.id && notice.departmentCode === teacher.department,
      canDelete: authorId === user.id,
    })),
  });
});

export const POST = route(async (request) => {
  const { user, denied } = await authorize("TEACHER");
  if (denied) return denied;

  const data = await parseBody(request, noticeSchema);
  const teacher = await requireTeacher(user);

  // The department always comes from the teacher's profile.
  const notice = await prisma.notice.create({
    data: { ...data, departmentCode: teacher.department, authorId: user.id },
    select: { id: true },
  });

  return NextResponse.json({ notice }, { status: 201 });
});

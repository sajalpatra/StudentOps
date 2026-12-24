import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { authorize } from "@/lib/guards";
import { requireStudent } from "@/lib/student";
import { getNotices } from "../_lib/data";

export const GET = route(async () => {
  const { user, denied } = await authorize("STUDENT");
  if (denied) return denied;

  const student = await requireStudent(user);
  const notices = await getNotices(student.department);

  return NextResponse.json({ notices });
});

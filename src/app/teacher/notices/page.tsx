import type { Metadata } from "next";
import { NoProfile } from "@/components/teacher/no-access";
import NoticesView from "@/components/teacher/notices-view";
import { requirePageRole } from "@/lib/guards";
import { getTeacherProfile } from "@/lib/teacher";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notices" };

export default async function NoticesPage() {
  const user = await requirePageRole("TEACHER");

  if (!(await getTeacherProfile(user))) return <NoProfile />;

  return <NoticesView />;
}

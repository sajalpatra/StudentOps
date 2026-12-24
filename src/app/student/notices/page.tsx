import type { Metadata } from "next";
import NoticeList from "@/components/student/notice-list";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notices" };

export default async function NoticesPage() {
  await requirePageRole("STUDENT");

  return <NoticeList />;
}

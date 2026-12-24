import type { Metadata } from "next";
import NoticeManager from "@/components/admin/notice-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Notices" };

export default async function NoticeManagerPage() {
  await requirePageRole("ADMIN");

  return <NoticeManager />;
}

import type { Metadata } from "next";
import TeacherManager from "@/components/admin/teacher-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Teachers" };

export default async function TeacherManagerPage() {
  await requirePageRole("ADMIN");

  return <TeacherManager />;
}

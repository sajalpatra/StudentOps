import type { Metadata } from "next";
import StudentManager from "@/components/admin/student-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Students" };

export default async function StudentManagerPage() {
  await requirePageRole("ADMIN");

  return <StudentManager />;
}

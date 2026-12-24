import type { Metadata } from "next";
import SubjectManager from "@/components/admin/subject-manager";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Subjects" };

export default async function SubjectManagerPage() {
  await requirePageRole("ADMIN");

  return <SubjectManager />;
}

import type { Metadata } from "next";
import ClassmateList from "@/components/student/classmate-list";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Classmates" };

export default async function ClassmatesPage() {
  await requirePageRole("STUDENT");

  return <ClassmateList />;
}

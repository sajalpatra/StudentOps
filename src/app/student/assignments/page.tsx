import type { Metadata } from "next";
import AssignmentList from "@/components/student/assignment-list";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage() {
  await requirePageRole("STUDENT");

  return <AssignmentList />;
}

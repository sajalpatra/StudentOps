import type { Metadata } from "next";
import StudentDashboard from "@/components/student/student-dashboard";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Overview" };

export default async function StudentPage() {
  await requirePageRole("STUDENT");

  return <StudentDashboard />;
}

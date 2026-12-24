import type { Metadata } from "next";
import AttendanceView from "@/components/student/attendance-view";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage() {
  await requirePageRole("STUDENT");

  return <AttendanceView />;
}

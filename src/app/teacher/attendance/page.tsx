import type { Metadata } from "next";
import AttendanceView from "@/components/teacher/attendance-view";
import { NoProfile, NoSubjects } from "@/components/teacher/no-access";
import { getPageSubjects, pickSubject } from "@/components/teacher/queries";
import { PageHeader } from "@/components/ui/page-header";
import { todayDateOnly } from "@/lib/dates";
import { requirePageRole } from "@/lib/guards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string | string[] }>;
}) {
  const user = await requirePageRole("TEACHER");
  const subjects = await getPageSubjects(user);

  if (!subjects) return <NoProfile />;

  const { subject } = await searchParams;

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Mark a class, or open a saved one to correct it."
      />
      {subjects.length === 0 ? (
        <NoSubjects />
      ) : (
        <AttendanceView
          subjects={subjects}
          initialSubjectId={pickSubject(subjects, subject) ?? subjects[0].id}
          today={todayDateOnly()}
        />
      )}
    </>
  );
}
